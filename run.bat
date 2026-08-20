@echo off
echo ===================================================
echo   Starting BigQuery Release Notes & X Broadcaster
echo ===================================================
echo.

set PATH=C:\Users\rayko\anaconda3\Library\bin;C:\Users\rayko\anaconda3\Scripts;C:\Users\rayko\anaconda3;%PATH%

if exist "C:\Users\rayko\anaconda3\python.exe" (
    "C:\Users\rayko\anaconda3\python.exe" app.py
) else (
    python app.py
)

pause
