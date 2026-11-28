@echo off
setlocal
rem Generates the missing card illustrations (double-click).
rem Heavy files (Python environment, ~7 GB model) go to ART_HOME, next to the game folder.
rem Arguments are passed to the generator, e.g.:  generer-images.bat --only village,smithy --force --seed 2

set "REPO=%~dp0..\.."
set "ART_HOME=%REPO%\..\DomigameArt"
set "HF_HOME=%ART_HOME%\hf"
set "HF_HUB_DISABLE_SYMLINKS_WARNING=1"
set "PYTHONIOENCODING=utf-8"
set "VENV_PY=%ART_HOME%\venv\Scripts\python.exe"

if exist "%VENV_PY%" goto generate

echo Premiere installation dans %ART_HOME% (environ 4 Go a telecharger)...
set "PY=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if exist "%PY%" goto install
set "PY="
for %%P in (python.exe) do set "PY=%%~$PATH:P"
if not defined PY goto nopython

:install
if not exist "%ART_HOME%" mkdir "%ART_HOME%"
"%PY%" -m venv "%ART_HOME%\venv" || goto failed
"%VENV_PY%" -m pip install --upgrade pip
"%VENV_PY%" -m pip install torch --index-url https://download.pytorch.org/whl/cu126 || goto failed
"%VENV_PY%" -m pip install diffusers transformers accelerate safetensors pillow huggingface_hub || goto failed

:generate
cd /d "%REPO%"
call npx tsx tools/art/export-cards.ts || goto failed
"%VENV_PY%" tools\art\generate.py %*
echo.
pause
exit /b 0

:nopython
echo Python 3.12 introuvable : installez-le depuis python.org puis relancez.
pause
exit /b 1

:failed
echo Une etape a echoue (voir le message ci-dessus).
pause
exit /b 1
