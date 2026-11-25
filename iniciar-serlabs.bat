@echo off
chcp 65001 >nul
set "ROOT_DIR=%~dp0"

echo Iniciando ambiente SERLabs (Docker, Backend e Frontend)...

start "SERLabs - Docker (MySQL)" cmd /k "cd /d "%ROOT_DIR%" && docker compose up"
start "SERLabs - Backend (Node.js)" cmd /k "cd /d "%ROOT_DIR%backend" && npm run dev"
start "SERLabs - Frontend (Vite)" cmd /k "cd /d "%ROOT_DIR%frontend" && npm run dev"

echo Os 3 terminais foram iniciados!
