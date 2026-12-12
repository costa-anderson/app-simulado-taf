@echo off
title Simulado TAF - servidor local de reserva
cd /d "%~dp0"
rem O app oficial roda no GitHub Pages. Este servidor e so reserva.
rem Para gerar um link publico pelo Cloudflare: set TUNEL=1 antes do node.
node server.js
pause
