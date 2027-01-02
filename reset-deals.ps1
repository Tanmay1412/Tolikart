# Resets the 24 sample deals by running the seed script (backend\app\seed.py).
# Every open deal without orders gets a fresh end time, starting number, stock and price levels.
# Deals that have already ended are closed, not reopened. Closed deals and deals
# with orders never change.
# You don't need it to keep deals open: when one ends, a new round starts by itself.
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
