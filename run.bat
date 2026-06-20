@echo off
:: Set the console window title
title ZipLink URL Shortener

echo ===================================================
echo   ZipLink URL Shortener - Starting Server
echo ===================================================
echo.
echo Launching Flask backend server...
echo Once started, open your web browser and navigate to:
echo.
echo   ===^> http://127.0.0.1:5000
echo.
echo Press Ctrl+C in this window to stop the server.
echo ===================================================
echo.

:: Automatically open the web browser
start "" "http://127.0.0.1:5000"

:: Run the Flask server
python app.py

:: Check if the python command succeeded, and pause if it failed
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Flask server failed to start or crashed.
    echo Make sure Python and Flask are installed correctly.
    echo.
    pause
)
