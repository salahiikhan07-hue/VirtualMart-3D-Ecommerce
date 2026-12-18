@echo off
cd /d "%~dp0"
if exist "%LOCALAPPDATA%\VirtualMart\database.xml" goto ready
echo First time MySQL setup
echo 1. Dedicated permanent MySQL on port 3307
echo 2. Existing MySQL80 service on port 3306 ^(requires its administrator password^)
choice /c 12 /m "Choose 1 or 2"
if errorlevel 2 goto existing
powershell.exe -NoProfile -File ".\backend\start-local.ps1" -Standalone
goto finish
:existing
powershell.exe -NoProfile -File ".\backend\start-local.ps1" -Existing
goto finish
:ready
powershell.exe -NoProfile -File ".\backend\start-local.ps1"
:finish
if errorlevel 1 pause
