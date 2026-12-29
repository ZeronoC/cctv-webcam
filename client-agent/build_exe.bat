@echo off
title Build CCTV-Agent-SMK.exe (Windows 10)
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo Membuat Python virtual environment...
  python -m venv .venv
)

echo Menginstal library & PyInstaller...
".venv\Scripts\pip.exe" install -r requirements.txt pyinstaller

echo Membangun file standalone CCTV-Agent-SMK.exe...
".venv\Scripts\pyinstaller.exe" ^
  --noconfirm ^
  --onefile ^
  --windowed ^
  --name "CCTV-Agent-SMK" ^
  --hidden-import "engineio.async_drivers.threading" ^
  --hidden-import "simple_websocket" ^
  --hidden-import "websocket" ^
  --hidden-import "pystray._win32" ^
  main.py

if exist "dist\CCTV-Agent-SMK.exe" (
  if exist "server_url.txt" copy /Y "server_url.txt" "dist\server_url.txt" >nul
  echo.
  echo ============================================================
  echo   BUILD BERHASIL!
  echo   File siap distribusi: client-agent\dist\CCTV-Agent-SMK.exe
  echo   Sertakan server_url.txt di samping .exe agar otomatis
  echo   mengarah ke IP server Ubuntu Anda.
  echo ============================================================
) else (
  echo BUILD GAGAL! Periksa pesan error di atas.
)
pause
