@echo off
title CCTV PC Monitor Server - Port 3123 (SMK Mekarwangi Cibinong)
cd /d "%~dp0server"
if not exist "node_modules" (
  echo Menginstal dependency server...
  call npm install
)
echo Menjalankan Server Dashboard CCTV di port 3123...
node src/index.js
pause
