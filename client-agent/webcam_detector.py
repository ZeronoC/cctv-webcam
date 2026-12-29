import os
import sys
from typing import Optional, Tuple

CONSENT_ROOT = r"SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\webcam"

FRIENDLY_NAMES = {
    "zoom.exe": "Zoom",
    "cpthost.exe": "Zoom",
    "chrome.exe": "Google Chrome (Meet/Web)",
    "msedge.exe": "Microsoft Edge (Meet/Web)",
    "firefox.exe": "Mozilla Firefox",
    "brave.exe": "Brave Browser",
    "teams.exe": "Microsoft Teams",
    "ms-teams.exe": "Microsoft Teams",
    "webexmta.exe": "Cisco Webex",
    "ciscocollabhost.exe": "Cisco Webex",
    "obs64.exe": "OBS Studio",
    "obs32.exe": "OBS Studio",
    "discord.exe": "Discord",
    "skype.exe": "Skype",
    "whatsapp.exe": "WhatsApp",
    "telegram.exe": "Telegram",
    "windowscamera": "Windows Camera",
}


def _normalize_exe_key(path_str: str) -> str:
    return os.path.abspath(path_str).replace("\\", "#").lower()


def _friendly_app_name(subkey_name: str) -> str:
    lower = subkey_name.lower()
    for token, label in FRIENDLY_NAMES.items():
        if token in lower:
            return label

    # Ambil bagian nama file terakhir dari format C:#Program Files#...#app.exe
    if "#" in subkey_name:
        exe = subkey_name.split("#")[-1]
        return exe.replace(".exe", "")
    # UWP package family name
    return subkey_name.split("_")[0]


def detect_other_app_using_webcam() -> Tuple[bool, Optional[str]]:
    """
    Mendeteksi apakah ada aplikasi LAIN (selain agent ini sendiri) yang sedang
    aktif menggunakan webcam di Windows 10/11 melalui Registry CapabilityAccessManager.

    Returns:
        (is_busy: bool, app_name: Optional[str])
    """
    if os.name != "nt":
        return False, None

    try:
        import winreg
    except ImportError:
        return False, None

    self_keys = {_normalize_exe_key(sys.executable), _normalize_exe_key(os.path.realpath(sys.executable))}
    base_exec = getattr(sys, "_base_executable", None)
    if base_exec:
        self_keys.add(_normalize_exe_key(base_exec))
        self_keys.add(_normalize_exe_key(os.path.realpath(base_exec)))
    self_basename = os.path.basename(sys.executable).lower()

    def scan_hive(subpath: str, skip_nonpackaged_container: bool = False) -> Optional[str]:
        try:
            parent = winreg.OpenKey(winreg.HKEY_CURRENT_USER, subpath)
        except OSError:
            return None

        try:
            subkey_count = winreg.QueryInfoKey(parent)[0]
            for i in range(subkey_count):
                name = winreg.EnumKey(parent, i)
                if skip_nonpackaged_container and name.lower() == "nonpackaged":
                    continue

                name_lower = name.lower()
                # Abaikan proses executable agent ini sendiri
                if name_lower in self_keys:
                    continue
                if getattr(sys, "frozen", False) and name_lower.endswith(f"#{self_basename}"):
                    continue

                try:
                    sub = winreg.OpenKey(parent, name)
                    try:
                        start_val, _ = winreg.QueryValueEx(sub, "LastUsedTimeStart")
                        stop_val, _ = winreg.QueryValueEx(sub, "LastUsedTimeStop")
                        if isinstance(start_val, int) and start_val > 0 and stop_val == 0:
                            return _friendly_app_name(name)
                    except OSError:
                        pass
                    finally:
                        winreg.CloseKey(sub)
                except OSError:
                    continue
        finally:
            winreg.CloseKey(parent)
        return None

    # Cek aplikasi Desktop (NonPackaged: Zoom, Chrome, Edge, Teams, OBS, dll.)
    found = scan_hive(CONSENT_ROOT + r"\NonPackaged")
    if found:
        return True, found

    # Cek aplikasi Windows Store / UWP (Windows Camera, WhatsApp Store, Teams Store, dll.)
    found_uwp = scan_hive(CONSENT_ROOT, skip_nonpackaged_container=True)
    if found_uwp:
        return True, found_uwp

    return False, None
