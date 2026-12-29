import base64
import os
import threading
import time
from typing import Callable, Optional

import cv2
import mss
import numpy as np

from webcam_detector import detect_other_app_using_webcam

QUALITY_PROFILES = {
    "low": {"cam_w": 480, "scr_w": 768, "jpeg_q": 55, "fps": 6},
    "medium": {"cam_w": 640, "scr_w": 1024, "jpeg_q": 68, "fps": 10},
    "high": {"cam_w": 960, "scr_w": 1280, "jpeg_q": 78, "fps": 13},
}


class CaptureEngine:
    """
    Engine penangkapan Webcam & Layar Komputer (On-Demand).
    - Saat idle (tidak dipantau), webcam MATI total.
    - Saat dipantau mode 'auto' atau 'webcam':
      * Cek apakah webcam dipakai aplikasi lain (Zoom, Chrome Meet, Teams, dll.).
      * Jika terpakai / gagal dibuka -> otomatis lepas webcam & kirim Layar Komputer.
    - Saat mode 'screen': langsung kirim Layar Komputer dan pastikan webcam mati.
    """

    def __init__(
        self,
        on_frame: Callable[[dict], None],
        on_status: Callable[[dict], None],
    ):
        self.on_frame = on_frame
        self.on_status = on_status

        self._lock = threading.Lock()
        self._streaming = False
        self._mode = "auto"  # 'auto' | 'webcam' | 'screen'
        self._quality = "medium"  # 'low' | 'medium' | 'high'

        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None

        self.active_source: Optional[str] = None
        self.fallback_reason: Optional[str] = None
        self.camera_busy_app: Optional[str] = None

    @property
    def is_streaming(self) -> bool:
        with self._lock:
            return self._streaming

    def start(self, mode: str = "auto", quality: str = "medium") -> None:
        with self._lock:
            self._mode = mode if mode in ("auto", "webcam", "screen") else "auto"
            self._quality = quality if quality in QUALITY_PROFILES else "medium"
            if self._streaming and self._thread and self._thread.is_alive():
                return
            self._streaming = True
            self._stop_event.clear()
            self._thread = threading.Thread(target=self._run_loop, name="CaptureLoop", daemon=True)
            self._thread.start()

    def set_mode(self, mode: str = "auto", quality: str = "medium") -> None:
        with self._lock:
            self._mode = mode if mode in ("auto", "webcam", "screen") else self._mode
            self._quality = quality if quality in QUALITY_PROFILES else self._quality

    def stop(self) -> None:
        with self._lock:
            self._streaming = False
            self._stop_event.set()
            t = self._thread
        if t and t.is_alive() and t is not threading.current_thread():
            t.join(timeout=3.0)
        self.active_source = None
        self.fallback_reason = None
        self.camera_busy_app = None

    def _open_camera(self) -> Optional[cv2.VideoCapture]:
        backends = [cv2.CAP_DSHOW, cv2.CAP_ANY] if os.name == "nt" else [cv2.CAP_ANY]
        for backend in backends:
            cap = None
            try:
                cap = cv2.VideoCapture(0, backend)
                if not cap or not cap.isOpened():
                    if cap:
                        cap.release()
                    continue
                cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
                cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
                cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

                # Uji baca beberapa frame (webcam tertentu butuh 1-3 frame warmup)
                ok = False
                for _ in range(5):
                    ret, frame = cap.read()
                    if ret and frame is not None and frame.size > 0:
                        ok = True
                        break
                    time.sleep(0.08)
                if ok:
                    return cap
                cap.release()
            except Exception:
                if cap:
                    try:
                        cap.release()
                    except Exception:
                        pass
        return None

    @staticmethod
    def _resize_max_width(img: np.ndarray, max_w: int) -> np.ndarray:
        h, w = img.shape[:2]
        if w <= max_w or w <= 0:
            return img
        scale = max_w / float(w)
        new_h = max(1, int(h * scale))
        return cv2.resize(img, (max_w, new_h), interpolation=cv2.INTER_AREA)

    def _emit_status_if_changed(self, last_sig: tuple, source: str, fallback: Optional[str], busy_app: Optional[str]):
        sig = (source, fallback, busy_app)
        if sig != last_sig:
            self.active_source = source
            self.fallback_reason = fallback
            self.camera_busy_app = busy_app
            try:
                self.on_status(
                    {
                        "streaming": True,
                        "activeSource": source,
                        "fallbackReason": fallback,
                        "cameraBusyApp": busy_app,
                    }
                )
            except Exception:
                pass
        return sig

    def _run_loop(self) -> None:
        cap: Optional[cv2.VideoCapture] = None
        sct = mss.mss()

        last_status_sig = (None, None, None)
        last_busy_check = 0.0
        cached_busy = False
        cached_busy_app: Optional[str] = None
        last_cam_retry = 0.0
        cam_fail_streak = 0
        hardware_cam_unavailable = False

        try:
            while not self._stop_event.is_set():
                loop_start = time.perf_counter()

                with self._lock:
                    if not self._streaming:
                        break
                    req_mode = self._mode
                    profile = QUALITY_PROFILES.get(self._quality, QUALITY_PROFILES["medium"])

                # Cek berkala (setiap 1 detik) apakah aplikasi lain sedang memakai webcam
                now = time.monotonic()
                if now - last_busy_check >= 1.0:
                    cached_busy, cached_busy_app = detect_other_app_using_webcam()
                    last_busy_check = now

                want_webcam = req_mode in ("auto", "webcam")
                frame_bgr = None
                source = "screen"
                fallback_reason = None
                busy_app_report = cached_busy_app if cached_busy else None

                if want_webcam:
                    if cached_busy:
                        # Webcam sedang dipakai Zoom / Google Meet / dll. -> segera lepas & fallback ke layar!
                        if cap is not None:
                            try:
                                cap.release()
                            except Exception:
                                pass
                            cap = None
                        fallback_reason = "camera_in_use"
                        source = "screen"
                        hardware_cam_unavailable = False
                    else:
                        # Kamera tidak dipakai aplikasi lain -> coba buka/baca webcam
                        if cap is None:
                            if not hardware_cam_unavailable or (now - last_cam_retry >= 4.0):
                                last_cam_retry = now
                                cap = self._open_camera()
                                if cap is None:
                                    hardware_cam_unavailable = True
                                    cam_fail_streak = 0
                                else:
                                    hardware_cam_unavailable = False
                                    cam_fail_streak = 0

                        if cap is not None:
                            ret, cam_frame = cap.read()
                            if ret and cam_frame is not None and cam_frame.size > 0:
                                frame_bgr = cam_frame
                                source = "webcam"
                                fallback_reason = None
                                cam_fail_streak = 0
                            else:
                                cam_fail_streak += 1
                                if cam_fail_streak >= 4:
                                    # Kamera terputus atau tiba-tiba diambil alih aplikasi lain
                                    try:
                                        cap.release()
                                    except Exception:
                                        pass
                                    cap = None
                                    hardware_cam_unavailable = True
                                    last_cam_retry = now
                                    fallback_reason = "camera_in_use"
                                    source = "screen"
                                else:
                                    time.sleep(0.05)
                                    continue
                        else:
                            # Tidak bisa membuka webcam -> fallback ke layar
                            fallback_reason = "camera_in_use" if cached_busy else "no_camera"
                            source = "screen"
                else:
                    # Mode 'screen' eksplisit -> pastikan webcam mati
                    if cap is not None:
                        try:
                            cap.release()
                        except Exception:
                            pass
                        cap = None
                    source = "screen"
                    fallback_reason = None

                # Jika sumber aktif adalah layar (baik mode screen maupun auto-fallback)
                if source == "screen":
                    try:
                        # Monitor[1] = monitor utama; fallback ke monitors[0] jika hanya 1 entry
                        monitor = sct.monitors[1] if len(sct.monitors) > 1 else sct.monitors[0]
                        raw = sct.grab(monitor)
                        arr = np.asarray(raw)
                        frame_bgr = arr[:, :, :3]  # BGRA -> BGR tanpa copy berlebih
                    except Exception:
                        time.sleep(0.25)
                        continue

                if frame_bgr is None:
                    time.sleep(0.1)
                    continue

                max_w = profile["scr_w"] if source == "screen" else profile["cam_w"]
                resized = self._resize_max_width(frame_bgr, max_w)
                h, w = resized.shape[:2]

                encode_ok, buf = cv2.imencode(
                    ".jpg", resized, [int(cv2.IMWRITE_JPEG_QUALITY), int(profile["jpeg_q"])]
                )
                if not encode_ok:
                    continue

                last_status_sig = self._emit_status_if_changed(
                    last_status_sig, source, fallback_reason, busy_app_report
                )

                b64 = base64.b64encode(buf.tobytes()).decode("ascii")
                try:
                    self.on_frame(
                        {
                            "image": b64,
                            "source": source,
                            "fallbackReason": fallback_reason,
                            "cameraBusyApp": busy_app_report,
                            "width": int(w),
                            "height": int(h),
                            "fps": int(profile["fps"]),
                            "ts": int(time.time() * 1000),
                        }
                    )
                except Exception:
                    pass

                # Jaga ritme FPS
                target_interval = 1.0 / max(1, profile["fps"])
                elapsed = time.perf_counter() - loop_start
                sleep_time = target_interval - elapsed
                if sleep_time > 0:
                    self._stop_event.wait(sleep_time)
        finally:
            if cap is not None:
                try:
                    cap.release()
                except Exception:
                    pass
            try:
                sct.close()
            except Exception:
                pass
            try:
                self.on_status(
                    {
                        "streaming": False,
                        "activeSource": None,
                        "fallbackReason": None,
                        "cameraBusyApp": None,
                    }
                )
            except Exception:
                pass
