@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Stop BlinkVaani AI
pushd "%~dp0" || exit /b 1
if not exist ".blinkvaani-env\Scripts\python.exe" (
  echo BlinkVaani has not been installed in this folder. Run setup.bat first.
  popd
  if not defined BLINKVAANI_NO_PAUSE pause
  exit /b 0
)
".blinkvaani-env\Scripts\python.exe" -m blinkvaani stop
if errorlevel 1 goto failed
popd
exit /b 0

:failed
echo Could not stop this copy of BlinkVaani. Review the message above.
popd
if not defined BLINKVAANI_NO_PAUSE pause
exit /b 1
