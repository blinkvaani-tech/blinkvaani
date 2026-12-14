@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Start BlinkVaani AI
pushd "%~dp0" || exit /b 1
set "BLINKVAANI_FROM_START=1"
if not exist "blinkvaani-requirements.txt" (
  echo Extract the entire project ZIP first, then open start_project.bat in the extracted folder.
  goto failed
)
call "%~dp0setup.bat"
if errorlevel 1 goto failed
if not defined BLINKVAANI_LANDMARK_MODEL if not exist "shape_predictor_68_face_landmarks.dat" if exist "..\shape_predictor_68_face_landmarks.dat" set "BLINKVAANI_LANDMARK_MODEL=%~dp0..\shape_predictor_68_face_landmarks.dat"
echo Opening BlinkVaani AI in your browser as soon as the local service is ready.
echo Keep this window open. To stop the project, double-click stop_project.bat.
".blinkvaani-env\Scripts\python.exe" -m blinkvaani serve --local-mail --open-browser
if errorlevel 1 goto failed
popd
exit /b 0

:failed
echo BlinkVaani could not start. Review the message above.
popd
if not defined BLINKVAANI_NO_PAUSE pause
exit /b 1
