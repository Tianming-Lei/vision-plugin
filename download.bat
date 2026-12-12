@echo off
rem Download model / output files from the local ComfyUI web server.
rem Usage:  download.bat model\checkpoints\RealVisXL_V5.0_fp16.safetensors
rem         download.bat user\output\2026-12-12\comfy-masterpiece-best-qua-0.png
rem ComfyUI endpoints: /model/<dir>/<name>   /user/<relative-path>   /system_stats
setlocal
set "COMFY=http://127.0.0.1:8188"
set "TARGET=%~1"
if not defined TARGET (
  echo Usage: download.bat model\checkpoints\xxx.safetensors
  echo   or:  download.bat user\output\2026-12-12\image.png
  exit /b 1
)
for %%F in ("%~dp0%TARGET%") do mkdir "%%~dpF" 2>nul
curl.exe -L --fail -o "%~dp0%TARGET%" "%COMFY%/%TARGET%"
if errorlevel 1 (
  echo download failed: %COMFY%/%TARGET%
  exit /b 1
)
echo saved: "%~dp0%TARGET%"
endlocal
