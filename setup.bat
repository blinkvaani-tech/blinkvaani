@echo off
setlocal EnableExtensions DisableDelayedExpansion
title BlinkVaani AI Setup
pushd "%~dp0" || exit /b 1
set "projectPython=.blinkvaani-env\Scripts\python.exe"
set "versionCheck=import struct,sys; sys.exit(0 if sys.version_info[:2]==(3,13) and struct.calcsize('P')==8 else 1)"
set "requirements=-r blinkvaani-requirements.txt"
if defined BLINKVAANI_POSTGRES_URL set "requirements=%requirements% -r postgres-requirements.txt"
if defined BLINKVAANI_GOOGLE_CLIENT_ID set "requirements=%requirements% -r google-requirements.txt"
set "PIP_DISABLE_PIP_VERSION_CHECK=1"

if exist "%projectPython%" (
  "%projectPython%" -c "%versionCheck%" >nul 2>nul
  if not errorlevel 1 goto packages
)

:find_python
where py.exe >nul 2>nul
if not errorlevel 1 (
  py.exe -3.13 -c "%versionCheck%" >nul 2>nul
  if not errorlevel 1 goto create_with_launcher
)
set "basePython=%LocalAppData%\Programs\Python\Python313\python.exe"
if exist "%basePython%" (
  "%basePython%" -c "%versionCheck%" >nul 2>nul
  if not errorlevel 1 goto create_with_python
)
set "basePython=python.exe"
where python.exe >nul 2>nul
if not errorlevel 1 (
  python.exe -c "%versionCheck%" >nul 2>nul
  if not errorlevel 1 goto create_with_python
)
if defined triedPythonInstall goto need_python
where winget.exe >nul 2>nul || goto need_python
echo Installing 64-bit Python 3.13 for your Windows account...
winget.exe install --id Python.Python.3.13 --exact --source winget --scope user --architecture x64 --accept-package-agreements --accept-source-agreements
if errorlevel 1 goto need_python
set "triedPythonInstall=1"
goto find_python

:create_with_launcher
echo Creating the BlinkVaani Python environment...
py.exe -3.13 -m venv .blinkvaani-env || goto failed
goto packages

:create_with_python
echo Creating the BlinkVaani Python environment...
"%basePython%" -m venv .blinkvaani-env || goto failed

:packages
echo Checking BlinkVaani's required packages...
"%projectPython%" -m pip install --no-index --only-binary=:all: %requirements% >nul 2>nul
if not errorlevel 1 goto verify
echo Installing missing packages. First setup can take a few minutes.
"%projectPython%" -m pip install --only-binary=:all: %requirements% || goto failed

:verify
"%projectPython%" -c "import cv2, dlib, sklearn, openpyxl, uvicorn, websockets; from blinkvaani.api import app" || goto failed
echo BlinkVaani packages are ready.
popd
if not defined BLINKVAANI_FROM_START if not defined BLINKVAANI_NO_PAUSE pause
exit /b 0

:need_python
echo Install 64-bit Python 3.13 from https://www.python.org/downloads/windows/
echo Then double-click start_project.bat again.
goto error_exit

:failed
echo Setup could not complete. Check the error above and your internet connection.

:error_exit
popd
if not defined BLINKVAANI_FROM_START if not defined BLINKVAANI_NO_PAUSE pause
exit /b 1
