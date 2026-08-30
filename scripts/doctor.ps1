$ErrorActionPreference = "Continue"
Write-Host "Awesome Local AI Studio doctor"
foreach ($cmd in @("bun","git","ollama","curl")) {
  if (Get-Command $cmd -ErrorAction SilentlyContinue) { Write-Host "[OK]   $cmd" } else { Write-Host "[MISS] $cmd" }
}
foreach ($dir in @("data","workspace","data/logs","data/backups")) { New-Item -ItemType Directory -Force -Path $dir | Out-Null; Write-Host "[OK]   $dir" }
try { Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2 | Out-Null; Write-Host "[OK]   Ollama API reachable" } catch { Write-Host "[INFO] Ollama offline; UI can still start" }
