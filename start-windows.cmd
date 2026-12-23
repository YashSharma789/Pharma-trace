@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 with npm before starting PharmaTrace.
 pause
 exit /b 1
)
if not exist "node_modules\.bin\esbuild.cmd" (
 call npm.cmd ci --no-audit --no-fund
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
call npm.cmd start
pause
