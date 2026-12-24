@echo off
rem Installs libraries on first run, bundles the client and starts the game server.
cd /d "%~dp0"
if not exist node_modules (
  echo Dang cai thu vien lan dau...
  call npm install || goto :fail
)
call npm run bundle || goto :fail
node server/main.ts
goto :eof

:fail
echo.
echo Co loi khi chuan bi game. Xem thong bao o tren.
pause
