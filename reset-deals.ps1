# Resets the 8 sample deals by running the seed script (backend\app\seed.py).
# Use it when the deal timers have run out: every deal gets a fresh end time.
# Note: it also resets each sample deal's starting number, stock and price levels.
#
# The database must be running first (.\start-dev.ps1 or docker compose up -d).
# Run it from the project folder:  .\reset-deals.ps1

$ErrorActionPreference = 'Stop'

# The seed script has to run from the backend folder (python -m app.seed).
Push-Location (Join-Path $PSScriptRoot 'backend')
try {
    .\venv\Scripts\python.exe -m app.seed
    if ($LASTEXITCODE -ne 0) {
        throw 'The seed script failed. Is the database running?'
    }
}
finally {
    # Go back to the folder you started in, even if something failed.
    Pop-Location
}
