#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "Memperbarui CCTV PC Monitor di $APP_DIR ..."

cd "$APP_DIR"
git pull origin main

echo "Memperbarui dependency server & mem-build ulang Web Dashboard..."
cd "$APP_DIR/server"
npm install --omit=dev

cd "$APP_DIR/dashboard"
npm install
npm run build

echo "Merestart service cctv-webcam..."
sudo systemctl restart cctv-webcam.service
sudo systemctl status cctv-webcam.service --no-pager -l
echo "Update selesai!"
