import ctypes
import json
import os
import platform
import socket
import sys
import time
from pathlib import Path

APP_DIR_NAME = "CCTVWebcamAgent"


def get_app_base_dir() -> Path:
    """Folder tempat executable (.exe) atau main.py berada."""
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


def get_config_dir() -> Path:
    appdata = os.environ.get("APPDATA") or str(Path.home())
    cfg_dir = Path(appdata) / APP_DIR_NAME
    cfg_dir.mkdir(parents=True, exist_ok=True)
    return cfg_dir


def get_config_path() -> Path:
    return get_config_dir() / "config.json"


def get_default_server_url() -> str:
    """
    Membaca server_url.txt di samping .exe/script jika disediakan oleh Tim IT
    saat deploy ke banyak PC kantor, default http://localhost:3123.
    """
    env_url = os.environ.get("CCTV_SERVER_URL", "").strip()
    if env_url:
        return env_url.rstrip("/")

    server_txt = get_app_base_dir() / "server_url.txt"
    if server_txt.exists():
        try:
            text = server_txt.read_text(encoding="utf-8").strip()
            if text:
                return text.rstrip("/")
        except Exception:
            pass

    return "http://localhost:3123"


def load_config() -> dict:
    path = get_config_path()
    default_cfg = {
        "server_url": get_default_server_url(),
        "device_id": "",
        "device_token": "",
        "device_name": "",
        "last_boot_id": "",
    }
    if not path.exists():
        return default_cfg
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        merged = {**default_cfg, **data}
        if not merged.get("server_url"):
            merged["server_url"] = get_default_server_url()
        return merged
    except Exception:
        return default_cfg


def save_config(cfg: dict) -> None:
    path = get_config_path()
    tmp_path = path.with_suffix(".tmp")
    tmp_path.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
    os.replace(tmp_path, path)


def clear_pairing_credentials(cfg: dict) -> dict:
    cfg["device_id"] = ""
    cfg["device_token"] = ""
    cfg["device_name"] = ""
    save_config(cfg)
    return cfg


def is_paired(cfg: dict) -> bool:
    return bool(cfg.get("device_id") and cfg.get("device_token"))


def get_windows_boot_id() -> str:
    """
    Menghasilkan ID unik per sesi boot Windows berdasarkan uptime OS.
    Berubah hanya ketika komputer benar-benar mati/reboot lalu menyala lagi.
    """
    try:
        if os.name == "nt":
            uptime_ms = ctypes.windll.kernel32.GetTickCount64()
            boot_epoch = time.time() - (uptime_ms / 1000.0)
            # Bulatkan ke blok 60 detik agar tidak fluktuatif oleh drift minor
            return f"winboot-{int(boot_epoch // 60)}"
    except Exception:
        pass
    return f"boot-{int(time.time() // 3600)}"


def get_local_ip(target_host: str = "8.8.8.8", target_port: int = 80) -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(1.5)
        s.connect((target_host, target_port))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        try:
            return socket.gethostbyname(socket.gethostname())
        except Exception:
            return "127.0.0.1"


def get_machine_info() -> dict:
    return {
        "hostname": socket.gethostname(),
        "localIp": get_local_ip(),
        "osInfo": f"{platform.system()} {platform.release()} ({platform.version()[:40]})",
    }
