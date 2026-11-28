@echo off
setlocal
cd /d "%~dp0"

set "BIND_ADDRESS=%~1"
set "SERVER_PORT=%~2"

if "%BIND_ADDRESS%"=="" set "BIND_ADDRESS=0.0.0.0"
if "%SERVER_PORT%"=="" set "SERVER_PORT=5201"

if not exist "%~dp0iperf3.exe" (
    echo iperf3.exe was not found in %~dp0
    exit /b 1
)

echo Starting iPerf3 server on %BIND_ADDRESS%:%SERVER_PORT%
echo Close the iPerf3 server window to stop it.
start "iPerf3 Server %BIND_ADDRESS%:%SERVER_PORT%" /D "%~dp0" "%~dp0iperf3.exe" -s -B %BIND_ADDRESS% -p %SERVER_PORT%
