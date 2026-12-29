# Panduan Instalasi & Penggunaan — CCTV PC Monitor (SMK Mekarwangi Cibinong)

Sistem pemantauan PC karyawan berbasis Web Dashboard ala CCTV (port **3123**) + Client Agent Windows 10.

---

## Ringkasan Alur Kerja

1. **Instalasi Pertama di PC Karyawan (Windows 10):**
   - Aplikasi menampilkan jendela **QR Code (Barcode)** + kode manual 6 digit (belum masuk latar belakang).
   - Admin membuka dashboard lewat **HP** atau PC → klik **Scan QR Tambah PC** → scan QR di layar PC klien → langsung beri **Nama PC** → klik **Simpan & Hubungkan**.
   - PC klien langsung menyimpan konfigurasi, mendaftar ke **Windows Startup** otomatis, menampilkan notifikasi *"Komputer ini dipantau"* selama **5 detik**, lalu berjalan tenang di latar belakang (*System Tray*).
2. **Saat Komputer Mati / Reboot:**
   - Aplikasi otomatis berjalan lagi di latar belakang saat Windows menyala, dan menampilkan notifikasi **5 detik** tepat 1 kali per boot/nyala ulang.
3. **Pemantauan di Web Dashboard:**
   - Halaman utama menampilkan **kotak-kotak preview** setiap PC.
   - Saat kotak diklik, webcam PC langsung menyala dan masuk ke tampilan **Live**.
   - **Gambar pertama** yang terlihat saat pertama kali dipantau otomatis disimpan sebagai **gambar kotak preview** di halaman depan.
   - Jika webcam sedang dipakai aplikasi lain (**Zoom, Google Meet, Microsoft Teams, OBS**, dll.), sistem otomatis beralih mengirim **Layar Komputer**.
   - Di dalam Live View tersedia tombol pilih sumber: **Otomatis**, **Webcam**, atau **Layar Komputer**.
4. **Akun & Persetujuan Admin:**
   - Akun Admin awal:
     - **Username:** `admin`
     - **Password:** `admin123` *(segera ubah lewat ikon kunci di pojok kanan atas setelah login)*
   - Pendaftar baru lewat menu **Daftar Akun Baru** akan berstatus **Menunggu Konfirmasi** hingga Admin menyetujui di menu **Manajemen Akun**.

---

## BAGIAN 1 — Uji Coba di PC Windows Saat Ini (Localhost / LAN)

### 1. Jalankan Server Dashboard (Port 3123)
Klik dua kali file **`start-server.bat`** di folder proyek (`c:\xampp\htdocs\cctv-webcam\start-server.bat`), atau lewat terminal:
```powershell
cd c:\xampp\htdocs\cctv-webcam\server
node src/index.js
```
Server akan tampil di:
- **Di PC ini:** `http://localhost:3123`
- **Dari HP (Wi-Fi/LAN sama):** lihat baris `LAN / HP : http://<IP-PC-Anda>:3123` yang tampil di terminal.

> **Catatan Windows Firewall (jika HP tidak bisa membuka alamat LAN):**
> Buka PowerShell sebagai **Administrator**, lalu izinkan port 3123:
> ```powershell
> New-NetFirewallRule -DisplayName "CCTV PC Monitor 3123" -Direction Inbound -Protocol TCP -LocalPort 3123 -Action Allow
> ```

### 2. Jalankan Client Agent di PC Windows Ini
Klik dua kali **`client-agent\run_agent.bat`**.
- Jendela **QR Code** akan muncul.
- Buka `http://<IP-PC-Anda>:3123` dari **HP**, login sebagai `admin` / `admin123`, tekan **Scan QR**, foto/scan QR di layar, lalu beri nama PC (misal: `PC-Tester-IT`).
- Setelah disimpan, jendela QR akan tertutup otomatis, muncul notifikasi **5 detik** di pojok kanan bawah layar, dan ikon aplikasi berpindah ke **System Tray** (pojok kanan bawah taskbar Windows).
- Klik kotak PC di dashboard untuk melihat **Live** (coba buka Zoom/Google Meet di browser untuk melihat perpindahan otomatis ke Layar Komputer!).

> **Tip Testing:**
> - Ingin tes ulang layar QR Code dari awal? Jalankan: `client-agent\run_agent.bat --reset-pairing`
> - Ingin tes popup notifikasi 5 detik tanpa restart PC? Jalankan: `client-agent\run_agent.bat --test-notif`

---

## BAGIAN 2 — Langkah Instalasi di Server Lokal Ubuntu

Ikuti langkah berikut ketika sudah siap memindahkan server ke **PC Server Lokal Ubuntu** di sekolah:

### Langkah 1: Ambil Proyek dari GitHub (Paling Mudah)
Di terminal server Ubuntu, jalankan:
```bash
sudo apt-get update && sudo apt-get install -y git
git clone https://github.com/ZeronoC/cctv-webcam.git ~/cctv-webcam
```
*(Jika nanti repo diubah ke Private, masukkan username GitHub dan Personal Access Token saat diminta.)*

> Alternatif tanpa GitHub (via SCP dari PC Windows):
> ```bash
> scp -r server dashboard deploy user_ubuntu@IP_SERVER_UBUNTU:~/cctv-webcam/
> ```

### Langkah 2: Jalankan Script Instalasi Otomatis Ubuntu
Masuk ke server Ubuntu (langsung di terminal atau lewat SSH), lalu jalankan:
```bash
cd ~/cctv-webcam
chmod +x deploy/ubuntu-install.sh
bash deploy/ubuntu-install.sh
```

Script di atas otomatis melakukan 5 hal:
1. Mengecek & menginstal **Node.js 20 LTS** jika belum terpasang.
2. Menginstal dependency backend (`server/`).
3. Mem-build Web Dashboard React (`dashboard/` → `server/public/`).
4. Membuka **port `3123/tcp`** di firewall UFW (jika aktif).
5. Mendaftarkan **systemd service (`cctv-webcam.service`)** agar server **otomatis menyala sendiri** setiap kali server Ubuntu di-reboot.

### Langkah 3: Verifikasi Server Ubuntu Berjalan
```bash
sudo systemctl status cctv-webcam
```
Jika statusnya `active (running)`, cek IP lokal server Ubuntu:
```bash
hostname -I
```
Buka browser di PC/HP pada jaringan sekolah:
`http://<IP-SERVER-UBUNTU>:3123`

> **Perintah berguna untuk pengelolaan server Ubuntu:**
> - Lihat log server: `sudo journalctl -u cctv-webcam -f`
> - Restart server: `sudo systemctl restart cctv-webcam`
> - Hentikan server: `sudo systemctl stop cctv-webcam`
> - Backup database & thumbnail: cukup salin folder `server/data/`

### Langkah 4: Atur IP Statis pada Server Ubuntu (Sangat Disarankan)
Pastikan PC server Ubuntu memakai **IP LAN statis** (misalnya `192.168.1.10` melalui Netplan atau DHCP Reservation di router sekolah) agar alamat server tidak berubah-ubah saat router/server mati lampu.

---

## BAGIAN 3 — Membuat File `.exe` & Memasang di PC Karyawan (Windows 10)

Agar di semua komputer karyawan Windows 10 **tidak perlu menginstal Python satu per satu**, buat 1 file `.exe` standalone di PC Windows Anda:

1. Buka file **`client-agent\server_url.txt`** dengan Notepad, lalu ubah isinya ke alamat Server Ubuntu Anda, contoh:
   ```text
   http://192.168.1.10:3123
   ```
2. Klik dua kali **`client-agent\build_exe.bat`** dan tunggu proses build selesai.
3. Hasilnya ada di folder **`client-agent\dist\`**:
   - `CCTV-Agent-SMK.exe`
   - `server_url.txt`
4. Salin **kedua file tersebut** ke folder permanen di setiap PC karyawan Windows 10, misalnya ke `C:\ProgramData\CCTV-Agent-SMK\`.
5. Jalankan `CCTV-Agent-SMK.exe` di PC karyawan tersebut:
   - Jendela **QR Code** otomatis muncul dan sudah mengarah ke Server Ubuntu (`http://192.168.1.10:3123`).
   - Scan QR dari **HP Admin**, beri nama PC karyawan tersebut, lalu klik **Simpan & Hubungkan**.
   - Selesai! Aplikasi otomatis terdaftar di **Windows Startup**, menampilkan notifikasi 5 detik, dan berjalan di latar belakang setiap kali komputer dinyalakan.

> **Tips Mengganti Server di PC Karyawan (Jika IP Server Berubah):**
> Klik kanan ikon kecil CCTV di **System Tray** (kanan bawah taskbar Windows) → pilih **"Ganti Server / Scan QR Ulang"**.
