@echo off
title Install Xprinter XP-370B Official TSPL2 Driver
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting Administrator permissions to install Xprinter XP-370B driver...
    powershell -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo ========================================================
echo   Installing Xprinter XP-370B (TSPL2 WHQL Driver)
echo ========================================================

set "DRV_DIR=%TEMP%\xprinter_xp370b_drv"
set "ZIP_FILE=%TEMP%\Xprinter_XP370B_TSPL_Driver.zip"
if exist "%DRV_DIR%" rmdir /s /q "%DRV_DIR%"
mkdir "%DRV_DIR%"

if exist "D:\Work\dakn-elbasha\public\drivers\Xprinter_XP370B_TSPL_Driver.zip" (
    copy /Y "D:\Work\dakn-elbasha\public\drivers\Xprinter_XP370B_TSPL_Driver.zip" "%ZIP_FILE%" >nul
) else (
    echo Downloading official driver package from server...
    powershell -NoProfile -Command "Invoke-WebRequest -Uri 'https://dakn-elbasha.vercel.app/drivers/Xprinter_XP370B_TSPL_Driver.zip' -OutFile '%ZIP_FILE%'"
)

powershell -NoProfile -Command "Expand-Archive -Path '%ZIP_FILE%' -DestinationPath '%DRV_DIR%' -Force"

echo Staging Microsoft-signed driver into Windows DriverStore...
pnputil /add-driver "%DRV_DIR%\x2prtv6.inf" /install

echo Binding Xprinter XP-370B to TSPL2 driver on detected USB port...
powershell -NoProfile -Command "$port = (Get-PrinterPort | Where-Object { $_.Description -match '370' -or $_.Name -eq 'USB005' } | Select-Object -First 1 -ExpandProperty Name); if (-not $port) { $port = 'USB005' }; Add-PrinterDriver -Name 'Xprinter XP-D8' -InfPath '%DRV_DIR%\x2prtv6.inf' -ErrorAction SilentlyContinue; Remove-Printer -Name 'Xprinter XP-370BM' -ErrorAction SilentlyContinue; Remove-Printer -Name 'Xprinter XP-370B' -ErrorAction SilentlyContinue; Add-Printer -Name 'Xprinter XP-370B' -DriverName 'Xprinter XP-D8' -PortName $port; Get-Printer -Name 'Xprinter XP-370B' | Format-Table Name, DriverName, PortName, PrinterStatus"

echo Sending Windows test page to Xprinter XP-370B...
rundll32 printui.dll,PrintUIEntry /k /n "Xprinter XP-370B"

echo.
echo DONE! Xprinter XP-370B is ready!
pause