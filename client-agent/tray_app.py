import os
import subprocess
import sys
import threading
import time
from typing import Optional

import pystray
import socketio
from PIL import Image, ImageDraw

from capture_engine import CaptureEngine
from config_manager import (
    clear_pairing_credentials,
    get_machine_info,
    save_config,
)
from webcam_detector import detect_other_app_using_webcam


def _create_tray_icon_image(connected: bool = False, streaming: bool = False) -> Image.Image:
    size = 64
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Lingkaran latar gelap
    draw.ellipse((4, 4, 60, 60), fill=(15, 23, 42, 255), outline=(6, 182, 212, 255), width=4)

    # Lensa kamera / indikator warna
    if streaming:
        dot_color = (244, 63, 94, 255)  # Merah saat live stream aktif
    elif connected:
        dot_color = (16, 185, 129, 255)  # Hijau saat online siaga
    else:
        dot_color = (148, 163, 184, 255)  # Abu saat offline/connecting

    draw.ellipse((19, 19, 45, 45), fill=dot_color)
    draw.ellipse((27, 27, 37, 37), fill=(255, 255, 255, 220))
    return img


class BackgroundAgent:
    """
    Menjalankan Client Agent di latar belakang (System Tray Windows 10)
    dengan auto-reconnect ke server & streaming On-Demand.
    """

    def __init__(self, cfg: dict):
        self.cfg = cfg
        self.connected = False
        self.unpaired = False
        self._stop_event = threading.Event()
        self._icon: Optional[pystray.Icon] = None

        self.sio = socketio.Client(
            reconnection=True,
            reconnection_attempts=0,
            reconnection_delay=2,
            reconnection_delay_max=10,
            logger=False,
            engineio_logger=False,
        )
        self.engine = CaptureEngine(
            on_frame=self._handle_frame,
            on_status=self._handle_stream_status,
        )
        self._register_socket_events()

    def _update_tray_visual(self):
        if not self._icon:
            return
        try:
            self._icon.icon = _create_tray_icon_image(
                connected=self.connected, streaming=self.engine.is_streaming
            )
            name = self.cfg.get("device_name") or "PC"
            if self.engine.is_streaming:
                state_txt = "LIVE"
            elif self.connected:
                state_txt = "Online (Siaga)"
            else:
                state_txt = "Menghubungkan..."
            self._icon.title = f"CCTV Monitor - {name} [{state_txt}]"
        except Exception:
            pass

    def _handle_frame(self, payload: dict):
        if self.connected and self.sio.connected:
            try:
                self.sio.emit("agent:frame", payload, namespace="/agent")
            except Exception:
                pass

    def _handle_stream_status(self, payload: dict):
        self._update_tray_visual()
        if self.connected and self.sio.connected:
            try:
                self.sio.emit("agent:status", payload, namespace="/agent")
            except Exception:
                pass

    def _register_socket_events(self):
        @self.sio.event(namespace="/agent")
        def connect():
            info = get_machine_info()
            auth_payload = {
                "deviceId": self.cfg.get("device_id"),
                "deviceToken": self.cfg.get("device_token"),
                **info,
            }

            def on_ack(res):
                if isinstance(res, dict) and res.get("ok"):
                    self.connected = True
                    new_name = res.get("deviceName")
                    if new_name and new_name != self.cfg.get("device_name"):
                        self.cfg["device_name"] = new_name
                        save_config(self.cfg)
                    self._update_tray_visual()
                else:
                    self.connected = False
                    self._update_tray_visual()

            self.sio.emit("agent:authenticate", auth_payload, namespace="/agent", callback=on_ack)

        @self.sio.event(namespace="/agent")
        def disconnect():
            self.connected = False
            self.engine.stop()
            self._update_tray_visual()

        @self.sio.on("agent:start_stream", namespace="/agent")
        def on_start_stream(data=None):
            data = data or {}
            mode = data.get("mode", "auto")
            quality = data.get("quality", "medium")
            self.engine.start(mode=mode, quality=quality)
            self._update_tray_visual()

        @self.sio.on("agent:set_mode", namespace="/agent")
        def on_set_mode(data=None):
            data = data or {}
            mode = data.get("mode", "auto")
            quality = data.get("quality", "medium")
            self.engine.set_mode(mode=mode, quality=quality)

        @self.sio.on("agent:stop_stream", namespace="/agent")
        def on_stop_stream(data=None):
            self.engine.stop()
            self._update_tray_visual()

        @self.sio.on("agent:unpaired", namespace="/agent")
        def on_unpaired(data=None):
            self.unpaired = True
            self.engine.stop()
            clear_pairing_credentials(self.cfg)
            self.shutdown()

    def _connection_worker(self):
        url = self.cfg.get("server_url", "http://localhost:3123")
        while not self._stop_event.is_set():
            if not self.sio.connected:
                try:
                    self.sio.connect(
                        url,
                        namespaces=["/agent"],
                        transports=["websocket", "polling"],
                        wait_timeout=10,
                    )
                except Exception:
                    self._stop_event.wait(4.0)
                    continue
            else:
                # Heartbeat ringan setiap 10 detik (tidak menyalakan kamera)
                busy, busy_app = detect_other_app_using_webcam()
                try:
                    self.sio.emit(
                        "agent:heartbeat",
                        {"cameraBusyApp": busy_app if busy else None},
                        namespace="/agent",
                    )
                except Exception:
                    pass
                self._stop_event.wait(10.0)

    def _relaunch_pairing(self, icon=None, item=None):
        """Hapus pairing saat ini lalu buka ulang jendela QR (mis. saat pindah ke server Ubuntu)."""
        self.engine.stop()
        clear_pairing_credentials(self.cfg)
        self.shutdown()

        # Luncurkan proses baru untuk menampilkan jendela QR Pairing
        try:
            if getattr(sys, "frozen", False):
                subprocess.Popen([sys.executable, "--reset-pairing"])
            else:
                main_py = os.path.abspath(os.path.join(os.path.dirname(__file__), "main.py"))
                subprocess.Popen([sys.executable, main_py, "--reset-pairing"])
        except Exception:
            pass

    def _on_exit(self, icon=None, item=None):
        self.shutdown()

    def shutdown(self):
        self._stop_event.set()
        self.engine.stop()
        try:
            if self.sio.connected:
                self.sio.disconnect()
        except Exception:
            pass
        if self._icon:
            try:
                self._icon.stop()
            except Exception:
                pass

    def run(self) -> bool:
        """
        Menjalankan agent di System Tray sampai dihentikan atau di-unpair oleh Admin.
        Mengembalikan True jika keluar karena di-unpair (perlu tampilkan QR lagi).
        """
        worker = threading.Thread(target=self._connection_worker, name="SocketWorker", daemon=True)
        worker.start()

        menu = pystray.Menu(
            pystray.MenuItem(
                lambda item: f"PC: {self.cfg.get('device_name') or 'Terhubung'}",
                None,
                enabled=False,
            ),
            pystray.MenuItem(
                lambda item: f"Server: {self.cfg.get('server_url')}",
                None,
                enabled=False,
            ),
            pystray.MenuItem(
                lambda item: "Status: LIVE Dipantau"
                if self.engine.is_streaming
                else ("Status: Online (Kamera Mati)" if self.connected else "Status: Menghubungkan..."),
                None,
                enabled=False,
            ),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem("Ganti Server / Scan QR Ulang", self._relaunch_pairing),
            pystray.MenuItem("Keluar Agent", self._on_exit),
        )

        self._icon = pystray.Icon(
            "CCTVWebcamAgentSMK",
            _create_tray_icon_image(False, False),
            f"CCTV Monitor - {self.cfg.get('device_name') or 'SMK Mekarwangi'}",
            menu,
        )
        self._icon.run()
        return self.unpaired
