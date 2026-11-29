@echo off
chcp 65001 >nul
title ALERTA MUNDO - Servidor local
setlocal
set "ROOT=%~dp0"
set "NODE_DIR=%ROOT%..\tools\node"
if not exist "%NODE_DIR%\node.exe" (
  echo [ERRO] Node portatil nao encontrado em "%NODE_DIR%".
  echo Instale o Node.js LTS ^(https://nodejs.org^) ou restaure a pasta tools\node.
  pause & exit /b 1
)
set "PATH=%NODE_DIR%;%PATH%"
cd /d "%ROOT%"

if not exist node_modules (
  echo Instalando dependencias...
  call npm.cmd install --no-audit --no-fund
)
if not exist node_modules\.prisma\client\index.js call npx.cmd prisma generate
call npx.cmd prisma db push --skip-generate >nul 2>&1

echo.
echo  ALERTA MUNDO iniciando em http://localhost:3000
echo  Admin: http://localhost:3000/admin  (feche esta janela para parar o servidor)
echo.
start "" cmd /c "timeout /t 8 /nobreak >nul & start http://localhost:3000"
call npm.cmd run dev
pause
