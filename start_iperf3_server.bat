@echo off
setlocal
cd /d %~dp0

:: Check if iperf3 server is running
tasklist /FI "IMAGENAME eq iperf3.exe" 2>NUL | find /I /N "iperf3.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo iperf3 server is already running.
    echo Do you want to stop it? (Y/N)
    choice /C YN /M "Stop the server?"
    if errorlevel 2 goto :eof
    taskkill /F /IM iperf3.exe
    echo Server stopped.
    goto :eof
)

echo Starting iperf3 server...
start /B iperf3 -s -B 192.168.10.203
timeout /t 2 /nobreak >nul

:: Verify if server started
tasklist /FI "IMAGENAME eq iperf3.exe" 2>NUL | find /I /N "iperf3.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo iperf3 server started successfully.
    echo Server is running on 192.168.10.203:5201
) else (
    echo Failed to start iperf3 server.
    echo Make sure iperf3 is installed and in PATH.
)

echo.
echo Press any key to close...
pause >nul