@echo off
setlocal
cd /d "%~dp0"
set "NODE_EXE=node"
where node >nul 2>nul
if errorlevel 1 (
  if exist "%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" (
    set "NODE_EXE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
  ) else (
    echo Node.js 20+ was not found. Please install Node.js and try again.
    exit /b 1
  )
)
if not exist "logs" mkdir "logs"
"%NODE_EXE%" scripts\update.mjs >> "logs\update.log" 2>&1
exit /b %errorlevel%
