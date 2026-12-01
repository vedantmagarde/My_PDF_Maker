@echo off
title Offline Image-to-PDF Studio Launcher
echo ===================================================
echo     Launching Offline Image-to-PDF Studio...
echo ===================================================
echo.

echo [1/3] Starting Backend Server (Port 5000)...
start "PDF Studio Backend" /D "C:\CODES__SSD512\My_PDF_Maker\server" cmd /k "npm run dev"

echo [2/3] Starting Frontend Server (Port 5173)...
start "PDF Studio Frontend" /D "C:\CODES__SSD512\My_PDF_Maker\client" cmd /k "npm run dev"

echo [3/3] Opening PDF Studio in your default browser...
ping 127.0.0.1 -n 3 >nul
start http://localhost:5173

echo.
echo ===================================================
echo  Offline Image-to-PDF Studio is running!
echo  URL: http://localhost:5173
echo  100% Offline • Ephemeral Privacy Active
echo  Keep the terminal windows open while using the app.
echo  To stop everything, run Stop-PDF-Studio.bat
echo ===================================================
exit
