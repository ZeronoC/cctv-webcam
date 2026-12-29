@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Membuat Python virtual environment...
  python -m venv .venv
  echo Menginstal library Client Agent...
  ".venv\Scripts\pip.exe" install -r requirements.txt
)
echo Menjalankan Client Agent...
start "" ".venv\Scripts\pythonw.exe" main.py %*
