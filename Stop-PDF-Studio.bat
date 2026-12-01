@echo off
title Stop Offline Image-to-PDF Studio
echo ===================================================
echo     Stopping Offline Image-to-PDF Studio...
echo ===================================================
echo.

echo Stopping processes on port 5000 (Backend)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5000') do taskkill /f /pid %%a >nul 2>&1

echo Stopping processes on port 5173 (Frontend)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5173') do taskkill /f /pid %%a >nul 2>&1

echo.
echo ===================================================
echo  All PDF Studio servers have been stopped!
echo ===================================================
exit
