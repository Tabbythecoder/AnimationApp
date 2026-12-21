@echo off
setlocal
cd /d "%~dp0.."
where electron >nul 2>&1 || goto missing
call electron .
exit /b %errorlevel%
:missing
echo Install Electron and add it to PATH. See docs\guide.md.
pause
exit /b 1
