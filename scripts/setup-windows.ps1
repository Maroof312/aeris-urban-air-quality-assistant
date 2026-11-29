$ErrorActionPreference = "Stop"
Write-Host "AERIS setup" -ForegroundColor Green
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js is not installed. Install Node.js 20+ first." }
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw "npm is not available." }
npm install
if (-not (Test-Path ".env.local")) { Copy-Item ".env.example" ".env.local"; Write-Host "Created .env.local. Add your keys before using Anthropic/WAQI." }
npm run typecheck
npm run lint
npm test
Write-Host "Setup checks completed. Start with: npm run dev" -ForegroundColor Green
