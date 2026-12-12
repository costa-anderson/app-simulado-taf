@echo off
title Simulado TAF - servidor
cd /d "%~dp0"
if not exist node_modules (
  echo Instalando dependencias pela primeira vez...
  call npm install --omit=dev
)
node server.js
pause
