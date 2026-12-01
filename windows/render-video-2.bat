@echo off
chcp 65001 >nul
cd /d "%~dp0.."
if not exist node_modules (
  echo Сначала запустите start-studio.bat один раз.
  pause
  exit /b 1
)
echo Собираю вторую серию, это займёт несколько минут...
call npx --yes pnpm@10 render2
if errorlevel 1 goto end
echo Готово: out\episode2.mp4
start "" out
:end
pause
