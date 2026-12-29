import argparse
import ctypes
import os
import sys

from config_manager import (
    clear_pairing_credentials,
    get_windows_boot_id,
    is_paired,
    load_config,
    save_config,
)
from notification import show_monitoring_notification
from qr_window import QRPairingWindow
from startup_manager import enable_windows_startup
from tray_app import BackgroundAgent

MUTEX_NAME = "Global\\CCTVWebcamAgentSMKMekarwangiMutex"


def acquire_single_instance_lock():
    """Mencegah aplikasi berjalan dobel di PC yang sama."""
    if os.name != "nt":
        return None
    kernel32 = ctypes.windll.kernel32
    handle = kernel32.CreateMutexW(None, False, MUTEX_NAME)
    ERROR_ALREADY_EXISTS = 183
    if kernel32.GetLastError() == ERROR_ALREADY_EXISTS:
        return False
    return handle


def main():
    parser = argparse.ArgumentParser(description="Client Agent CCTV PC Monitor - SMK Mekarwangi Cibinong")
    parser.add_argument("--server", help="Override alamat server (contoh: http://192.168.1.10:3123)")
    parser.add_argument("--reset-pairing", action="store_true", help="Reset pairing dan tampilkan QR Code lagi")
    parser.add_argument("--test-notif", action="store_true", help="Paksa tampilkan notifikasi 5 detik saat dijalankan")
    args, _ = parser.parse_known_args()

    lock = acquire_single_instance_lock()
    if lock is False and not args.reset_pairing:
        print("[Agent] Aplikasi sudah berjalan di latar belakang.")
        sys.exit(0)

    cfg = load_config()
    if args.server:
        cfg["server_url"] = args.server.strip().rstrip("/")
        save_config(cfg)

    if args.reset_pairing:
        cfg = clear_pairing_credentials(cfg)

    while True:
        just_installed_now = False

        # TAHAP 1: Jika baru pertama kali diinstal (belum ter-pairing),
        # JANGAN disembunyikan -> tampilkan jendela QR Code untuk di-scan Admin!
        if not is_paired(cfg):
            qr_win = QRPairingWindow(cfg["server_url"])
            paired = qr_win.run()
            if not paired:
                # User menutup jendela QR sebelum pairing selesai
                sys.exit(0)

            cfg["server_url"] = paired["server_url"]
            cfg["device_id"] = paired["device_id"]
            cfg["device_token"] = paired["device_token"]
            cfg["device_name"] = paired["device_name"]
            cfg["last_boot_id"] = get_windows_boot_id()
            save_config(cfg)

            # Daftarkan auto-start otomatis saat Windows menyala / reboot
            enable_windows_startup()
            just_installed_now = True

        # TAHAP 2: Pastikan auto-start terdaftar & cek aturan Notifikasi 5 Detik
        # Muncul HANYA saat baru diinstal/pairing ATAU saat komputer baru menyala/reboot!
        enable_windows_startup()
        current_boot_id = get_windows_boot_id()
        is_fresh_reboot = cfg.get("last_boot_id") != current_boot_id

        if just_installed_now or is_fresh_reboot or args.test_notif:
            cfg["last_boot_id"] = current_boot_id
            save_config(cfg)
            args.test_notif = False
            # Tampilkan notifikasi tepat 5 detik (non-blocking agar koneksi ke server tetap langsung jalan)
            show_monitoring_notification(cfg.get("device_name", ""), blocking=False)

        # TAHAP 3: Berjalan tenang di latar belakang (System Tray)
        agent = BackgroundAgent(cfg)
        was_unpaired = agent.run()
        if was_unpaired:
            # Jika Admin menghapus PC dari dashboard, muat ulang config lalu kembali tampilkan QR
            cfg = load_config()
            continue
        break


if __name__ == "__main__":
    main()
