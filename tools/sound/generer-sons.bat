@echo off
setlocal
rem Generates the game sounds (double-click). Same Python environment as the card images (..\DomigameArt).
rem Arguments are passed to the generator, e.g.:  generer-sons.bat --only coins,attack --force
rem   generer-sons.bat --connexion      enregistre le jeton Hugging Face (une seule fois)
rem   generer-sons.bat --ecouter        ouvre la page pour ecouter les essais

set "REPO=%~dp0..\.."
set "ART_HOME=%REPO%\..\DomigameArt"
set "HF_HOME=%ART_HOME%\hf"
set "HF_HUB_DISABLE_SYMLINKS_WARNING=1"
set "PYTHONIOENCODING=utf-8"
set "VENV_PY=%ART_HOME%\venv\Scripts\python.exe"

if exist "%VENV_PY%" goto extras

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

:extras
rem Audio extras (only the first time): MP3 encoder and the sampler of Stable Audio
"%VENV_PY%" -c "import lameenc, torchsde" 2>nul || "%VENV_PY%" -m pip install lameenc torchsde sentencepiece || goto failed

if /i "%~1"=="--connexion" goto login

cd /d "%REPO%"
"%VENV_PY%" tools\sound\generate_sounds.py %*
echo.
pause
exit /b 0

:login
echo Collez votre jeton Hugging Face (huggingface.co, Settings ^> Access Tokens) puis Entree.
"%VENV_PY%" -c "from huggingface_hub import login; login()"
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
