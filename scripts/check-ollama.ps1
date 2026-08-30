$ErrorActionPreference = "Stop"
$Url = if ($env:OLLAMA_URL) { $env:OLLAMA_URL } else { "http://127.0.0.1:11434" }
Write-Host "Checking Ollama at $Url"
$data = Invoke-RestMethod -Uri "$Url/api/tags" -TimeoutSec 3
if (-not $data.models) { Write-Host "No models installed"; exit 0 }
$data.models | ForEach-Object { Write-Host "- $($_.name)" }
