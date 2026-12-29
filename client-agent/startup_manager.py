import os
import sys
from pathlib import Path

RUN_KEY_PATH = r"Software\Microsoft\Windows\CurrentVersion\Run"
APP_REG_NAME = "CCTVWebcamAgentSMK"


def get_startup_command() -> str:
    """Perintah untuk auto-start aplikasi saat Windows login."""
    if getattr(sys, "frozen", False):
        exe_path = os.path.abspath(sys.executable)
        return f'"{exe_path}"'

    # Saat dijalankan via Python script: gunakan pythonw.exe agar jalan tanpa jendela console hitam
    python_exe = Path(sys.executable).resolve()
    pythonw = python_exe.with_name("pythonw.exe")
    runner = str(pythonw if pythonw.exists() else python_exe)
    main_script = str(Path(__file__).resolve().parent / "main.py")
    return f'"{runner}" "{main_script}"'


def enable_windows_startup() -> bool:
    if os.name != "nt":
        return False
    try:
        import winreg

        cmd = get_startup_command()
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY_PATH, 0, winreg.KEY_SET_VALUE) as key:
            winreg.SetValueEx(key, APP_REG_NAME, 0, winreg.REG_SZ, cmd)
        return True
    except Exception as exc:
        print(f"[Startup] Gagal mendaftarkan auto-start: {exc}")
        return False


def disable_windows_startup() -> bool:
    if os.name != "nt":
        return False
    try:
        import winreg

        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY_PATH, 0, winreg.KEY_SET_VALUE) as key:
            winreg.DeleteValue(key, APP_REG_NAME)
        return True
    except FileNotFoundError:
        return True
    except Exception:
        return False
