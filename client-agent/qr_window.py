import threading
import tkinter as tk
from typing import Optional

import qrcode
import socketio
from PIL import Image, ImageTk

from config_manager import get_machine_info


class QRPairingWindow:
    """
    Jendela setup yang muncul saat pertama kali aplikasi diinstal (sebelum ter-pairing).
    Menampilkan QR Code (Barcode) + Kode 6 Digit agar Admin bisa scan pakai HP
    dan langsung memberi nama PC dari dashboard server.
    """

    def __init__(self, initial_server_url: str):
        self.server_url = initial_server_url.rstrip("/")
        self.paired_result: Optional[dict] = None
        self._closed = False
        self._sio: Optional[socketio.Client] = None
        self._qr_photo = None

        self.root = tk.Tk()
        self.root.title("Hubungkan PC — CCTV Monitor SMK Mekarwangi Cibinong")
        self.root.configure(bg="#020617")
        self.root.resizable(False, False)

        win_w, win_h = 460, 620
        sx = self.root.winfo_screenwidth()
        sy = self.root.winfo_screenheight()
        self.root.geometry(f"{win_w}x{win_h}+{(sx - win_w) // 2}+{(sy - win_h) // 2}")
        self.root.protocol("WM_DELETE_WINDOW", self._on_close)

        self._build_ui()

    def _build_ui(self):
        # Header
        header = tk.Frame(self.root, bg="#0f172a", padx=20, pady=16)
        header.pack(fill="x")

        tk.Label(
            header,
            text="HUBUNGKAN PC KE DASHBOARD CCTV",
            bg="#0f172a",
            fg="#38bdf8",
            font=("Segoe UI", 12, "bold"),
        ).pack(anchor="w")

        tk.Label(
            header,
            text="Tim IT SMK Mekarwangi Cibinong • Instalasi Pertama",
            bg="#0f172a",
            fg="#94a3b8",
            font=("Segoe UI", 9),
        ).pack(anchor="w", pady=(2, 0))

        # Body
        body = tk.Frame(self.root, bg="#020617", padx=22, pady=16)
        body.pack(fill="both", expand=True)

        # Alamat Server
        srv_label = tk.Label(
            body,
            text="Alamat Server Dashboard:",
            bg="#020617",
            fg="#cbd5e1",
            font=("Segoe UI", 9, "bold"),
        )
        srv_label.pack(anchor="w")

        srv_row = tk.Frame(body, bg="#020617")
        srv_row.pack(fill="x", pady=(4, 12))

        self.server_var = tk.StringVar(value=self.server_url)
        self.server_entry = tk.Entry(
            srv_row,
            textvariable=self.server_var,
            bg="#0f172a",
            fg="#f8fafc",
            insertbackground="#38bdf8",
            relief="flat",
            font=("Consolas", 10),
            highlightthickness=1,
            highlightbackground="#334155",
            highlightcolor="#06b6d4",
        )
        self.server_entry.pack(side="left", fill="x", expand=True, ipady=6, padx=(0, 8))

        self.btn_connect = tk.Button(
            srv_row,
            text="Hubungkan",
            command=self._reconnect_with_entry,
            bg="#06b6d4",
            fg="#020617",
            activebackground="#22d3ee",
            relief="flat",
            font=("Segoe UI", 9, "bold"),
            padx=12,
            pady=5,
            cursor="hand2",
        )
        self.btn_connect.pack(side="right")

        # QR Container
        qr_card = tk.Frame(body, bg="#0f172a", padx=18, pady=18, highlightbackground="#1e293b", highlightthickness=1)
        qr_card.pack(fill="x")

        self.qr_label = tk.Label(
            qr_card,
            text="Menghubungkan ke server...\nQR Code akan tampil di sini.",
            bg="#1e293b",
            fg="#94a3b8",
            font=("Segoe UI", 10),
            width=30,
            height=13,
            justify="center",
        )
        self.qr_label.pack(pady=(0, 12))

        tk.Label(
            qr_card,
            text="KODE PAIRING MANUAL (6 DIGIT):",
            bg="#0f172a",
            fg="#64748b",
            font=("Segoe UI", 8, "bold"),
        ).pack()

        self.code_label = tk.Label(
            qr_card,
            text="------",
            bg="#0f172a",
            fg="#f8fafc",
            font=("Consolas", 22, "bold"),
        )
        self.code_label.pack(pady=(2, 4))

        # Status & Instruksi
        self.status_label = tk.Label(
            body,
            text="Menghubungkan ke server...",
            bg="#020617",
            fg="#fbbf24",
            font=("Segoe UI", 9, "bold"),
            wraplength=410,
            justify="center",
        )
        self.status_label.pack(pady=(12, 4))

        tk.Label(
            body,
            text="Buka Dashboard di HP/PC Admin → klik 'Scan QR Tambah PC'\n→ arahkan kamera ke QR di atas dan beri nama PC ini.",
            bg="#020617",
            fg="#94a3b8",
            font=("Segoe UI", 8.5),
            justify="center",
        ).pack()

    def _safe_ui(self, fn):
        if self._closed:
            return
        try:
            self.root.after(0, fn)
        except Exception:
            pass

    def _set_status(self, text: str, color: str = "#94a3b8"):
        self._safe_ui(lambda: self.status_label.config(text=text, fg=color))

    def _display_qr(self, qr_payload: str, pair_code: str):
        def render():
            qr = qrcode.QRCode(
                version=None,
                error_correction=qrcode.constants.ERROR_CORRECT_M,
                box_size=8,
                border=3,
            )
            qr.add_data(qr_payload)
            qr.make(fit=True)
            img = qr.make_image(fill_color="black", back_color="white").convert("RGB")
            img = img.resize((245, 245), Image.Resampling.NEAREST)
            self._qr_photo = ImageTk.PhotoImage(img)
            self.qr_label.config(image=self._qr_photo, text="", bg="white", width=245, height=245)

            pretty_code = f"{pair_code[:3]} {pair_code[3:]}" if len(pair_code) == 6 else pair_code
            self.code_label.config(text=pretty_code, fg="#38bdf8")
            self.status_label.config(
                text="Siap! Silakan scan QR Code ini dari HP / Dashboard Admin...",
                fg="#34d399",
            )

        self._safe_ui(render)

    def _disconnect_sio(self):
        if self._sio is not None:
            try:
                self._sio.disconnect()
            except Exception:
                pass
            self._sio = None

    def _reconnect_with_entry(self):
        new_url = self.server_var.get().strip().rstrip("/")
        if not new_url:
            self._set_status("Alamat server tidak boleh kosong.", "#f87171")
            return
        if not (new_url.startswith("http://") or new_url.startswith("https://")):
            new_url = "http://" + new_url
            self.server_var.set(new_url)
        self.server_url = new_url
        self._start_socket_thread()

    def _start_socket_thread(self):
        self._disconnect_sio()
        self._set_status(f"Menghubungkan ke {self.server_url}...", "#fbbf24")
        threading.Thread(target=self._socket_worker, args=(self.server_url,), daemon=True).start()

    def _socket_worker(self, url: str):
        sio = socketio.Client(
            reconnection=True,
            reconnection_attempts=0,
            reconnection_delay=2,
            reconnection_delay_max=5,
            logger=False,
            engineio_logger=False,
        )
        self._sio = sio

        @sio.event(namespace="/agent")
        def connect():
            self._set_status("Terhubung ke server, membuat QR Code...", "#38bdf8")
            sio.emit("agent:request_pairing", get_machine_info(), namespace="/agent")

        @sio.on("agent:pairing_ready", namespace="/agent")
        def on_pairing_ready(data):
            qr_payload = data.get("qrPayload", "")
            pair_code = data.get("pairCode", "")
            if qr_payload:
                self._display_qr(qr_payload, pair_code)

        @sio.on("agent:paired", namespace="/agent")
        def on_paired(data):
            self.paired_result = {
                "server_url": url,
                "device_id": data.get("deviceId", ""),
                "device_token": data.get("deviceToken", ""),
                "device_name": data.get("deviceName", "PC"),
            }
            name = self.paired_result["device_name"]
            self._set_status(
                f'Berhasil terhubung sebagai "{name}"! Masuk ke mode latar belakang...',
                "#34d399",
            )
            self._safe_ui(lambda: self.root.after(1400, self._finish_paired))

        @sio.event(namespace="/agent")
        def disconnect():
            if not self.paired_result and not self._closed:
                self._set_status("Koneksi ke server terputus. Mencoba menyambung ulang...", "#fbbf24")

        try:
            sio.connect(url, namespaces=["/agent"], transports=["websocket", "polling"], wait_timeout=10)
        except Exception as exc:
            if not self._closed and self._sio is sio:
                self._set_status(
                    f"Gagal terhubung ke {url}.\nPastikan server aktif di port 3123 dan alamat IP benar.",
                    "#f87171",
                )

    def _finish_paired(self):
        self._closed = True
        self._disconnect_sio()
        try:
            self.root.destroy()
        except Exception:
            pass

    def _on_close(self):
        self._closed = True
        self._disconnect_sio()
        try:
            self.root.destroy()
        except Exception:
            pass

    def run(self) -> Optional[dict]:
        self._start_socket_thread()
        self.root.mainloop()
        return self.paired_result
