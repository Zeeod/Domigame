@echo off
setlocal
rem Copies the generated illustrations (data\card-images) to the game folder on the NAS.
rem Only new or changed images are copied; nothing is deleted on the NAS.
rem Change NAS_DIR if your share has another name.

set "NAS_DIR=\\NAS_ZEEOD\docker\dominion\data\card-images"
set "SRC=%~dp0..\..\data\card-images"

if exist "%NAS_DIR%\.." goto copy
echo Dossier du NAS introuvable : %NAS_DIR%
echo Verifiez que le NAS est allume et que le partage "docker" est accessible.
pause
exit /b 1

:copy
robocopy "%SRC%" "%NAS_DIR%" *.jpg *.png /XO /NFL /NDL /NJH /NP
if %ERRORLEVEL% GEQ 8 goto failed
if exist "%SRC%\films" robocopy "%SRC%\films" "%NAS_DIR%\films" *.webp films.json /XO /NFL /NDL /NJH /NP
if %ERRORLEVEL% GEQ 8 goto failed
echo Images envoyees sur le NAS. Faites Ctrl+F5 dans le jeu pour les voir.
pause
exit /b 0

:failed
echo La copie a echoue.
pause
exit /b 1
