@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0Construire-Release.ps1" -RepoPath "%~dp0..\.."
set "RESULT=%ERRORLEVEL%"
if "%RESULT%"=="0" echo ZIP de test dans dist. Aucune publication GitHub.
pause
exit /b %RESULT%
