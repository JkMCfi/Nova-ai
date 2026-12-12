@echo off
cd /d "%~dp0"
where npm >nul 2>nul || (echo Install Node.js from https://nodejs.org and run this again. & pause & exit /b 1)
if not exist .env.local (
  copy .env.example .env.local >nul
  echo Add your API key in the file that opens, save it, then close Notepad.
  notepad .env.local
)
call npm install || (pause & exit /b 1)
start "" cmd /c "timeout /t 6 >nul & start http://localhost:3000"
call npm run dev
pause
