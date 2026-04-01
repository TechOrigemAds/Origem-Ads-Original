$ErrorActionPreference='Stop'
Set-Location 'c:\Users\João Bosco\Origem Ads MVP\dashboard'
$job = Start-Job -ScriptBlock {
  Set-Location 'c:\Users\João Bosco\Origem Ads MVP\dashboard'
  npm run dev
}
try {
  $ready = $false
  for ($i=0; $i -lt 90; $i++) {
    try {
      $resp = Invoke-WebRequest -UseBasicParsing 'http://localhost:3000'
      if ($resp.StatusCode -ge 200) { $ready = $true; break }
    } catch {}
    Start-Sleep -Seconds 2
  }

  if (-not $ready) {
    Write-Output 'SERVER_NOT_READY'
    Receive-Job -Id $job.Id -Keep | Select-Object -Last 80
    exit 3
  }

  node .tmp-policyA-gate.mjs
  $nodeExit = $LASTEXITCODE
  if ($nodeExit -ne 0) { exit $nodeExit }
}
finally {
  Stop-Job -Id $job.Id -ErrorAction SilentlyContinue | Out-Null
  Receive-Job -Id $job.Id -ErrorAction SilentlyContinue | Out-Null
  Remove-Job -Id $job.Id -Force -ErrorAction SilentlyContinue
}
