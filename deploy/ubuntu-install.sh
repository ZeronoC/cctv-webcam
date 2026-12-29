#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_USER="${SUDO_USER:-$USER}"
PORT=3123

echo "================================================================"
echo "  INSTALASI SERVER CCTV PC MONITOR - SMK MEKARWANGI CIBINONG"
echo "  Direktori : $APP_DIR"
echo "  Port      : $PORT"
echo "================================================================"

# 1. Cek / Instal Node.js 20 LTS jika belum ada
if ! command -v node >/dev/null 2>&1; then
  echo "[1/5] Node.js belum terpasang. Menginstal Node.js 20 LTS..."
  sudo apt-get update
  sudo apt-get install -y curl ca-certificates gnupg
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
else
  echo "[1/5] Node.js terdeteksi: $(node -v)"
fi

# 2. Instal dependency backend server
echo "[2/5] Menginstal dependency backend server..."
cd "$APP_DIR/server"
npm install --omit=dev

# 3. Build web dashboard ke server/public
echo "[3/5] Membangun Web Dashboard (React -> server/public)..."
cd "$APP_DIR/dashboard"
npm install
npm run build

# 4. Buka port 3123 di UFW jika firewall aktif
echo "[4/5] Mengonfigurasi firewall UFW untuk port $PORT..."
if command -v ufw >/dev/null 2>&1 && sudo ufw status | grep -q "Status: active"; then
  sudo ufw allow ${PORT}/tcp comment "CCTV PC Monitor SMK"
  echo "      Port ${PORT}/tcp diizinkan pada UFW."
else
  echo "      UFW tidak aktif / tidak terpasang, dilewati."
fi

# 5. Daftarkan systemd service agar auto-start saat Ubuntu reboot
echo "[5/5] Mendaftarkan systemd service (cctv-webcam.service)..."
NODE_BIN="$(command -v node)"
TMP_SERVICE="/tmp/cctv-webcam.service"
sed \
  -e "s|REPLACE_USER|${RUN_USER}|g" \
  -e "s|REPLACE_APP_DIR|${APP_DIR}|g" \
  -e "s|/usr/bin/node|${NODE_BIN}|g" \
  "$APP_DIR/deploy/cctv-webcam.service" > "$TMP_SERVICE"

sudo cp "$TMP_SERVICE" /etc/systemd/system/cctv-webcam.service
rm -f "$TMP_SERVICE"
sudo systemctl daemon-reload
sudo systemctl enable cctv-webcam.service
sudo systemctl restart cctv-webcam.service

LOCAL_IP="$(hostname -I | awk '{print $1}')"
echo ""
echo "================================================================"
echo "  INSTALASI SELESAI!"
echo "  Status Service : sudo systemctl status cctv-webcam"
echo "  Dashboard URL  : http://${LOCAL_IP}:${PORT}"
echo "  Login Awal     : admin / admin123 (segera ubah setelah login)"
echo "================================================================"
