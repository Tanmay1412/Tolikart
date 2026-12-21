# Starts everything Tolikart needs for development:
#   1. the PostgreSQL database (Docker), in the background
#   2. the FastAPI backend, in its own PowerShell window (http://127.0.0.1:8000)
#   3. the React frontend, in its own PowerShell window (http://localhost:5173)
#
# Run it from the project folder:  .\start-dev.ps1
# To stop: press Ctrl+C in each window (or close them), then: docker compose stop

$ErrorActionPreference = 'Stop'

# The folder this script is in, so it works from any current folder.
$root = $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'

Write-Host 'Starting the database...'
# --wait: don't return until the database passes its health check,
# so the backend doesn't start before PostgreSQL is ready.
docker compose --file (Join-Path $root 'docker-compose.yml') up --detach --wait
if ($LASTEXITCODE -ne 0) {
    throw 'docker compose failed. Is Docker Desktop running?'
}

Write-Host 'Opening the backend window...'
# Runs the venv's own python, which is the same as activating the venv first.
Start-Process powershell -WorkingDirectory $backend -ArgumentList @(
    '-NoExit',
    '-Command',
    "`$Host.UI.RawUI.WindowTitle = 'Tolikart backend'; .\venv\Scripts\python.exe -m uvicorn app.main:app --reload"
)

Write-Host 'Opening the frontend window...'
Start-Process powershell -WorkingDirectory $frontend -ArgumentList @(
    '-NoExit',
    '-Command',
    "`$Host.UI.RawUI.WindowTitle = 'Tolikart frontend'; npm run dev"
)

Write-Host ''
Write-Host 'Done. Open http://localhost:5173 once both windows say they are ready.'
Write-Host 'To stop: Ctrl+C in each window, then run: docker compose stop'
