# dsh-arxiv-digest: external HTTP helper.
# Node cannot reach external HTTPS directly in this corporate network
# (authenticated proxy), but PowerShell IWR uses the system proxy with
# transparent credentials. Pipeline calls this script for arXiv access.
#
# Usage:
#   http-fetch.ps1 -Mode text    -Url <url> -OutFile <path>   # write body as UTF-8 text
#   http-fetch.ps1 -Mode binary  -Url <url> -OutFile <path>   # download raw bytes
#
# arXiv is rate-limited per shared egress IP; retry with exponential backoff.
param(
  [Parameter(Mandatory = $true)][string]$Mode,
  [Parameter(Mandatory = $true)][string]$Url,
  [Parameter(Mandatory = $true)][string]$OutFile,
  [int]$MaxAttempts = 6
)
$ErrorActionPreference = 'Stop'
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls13
} catch {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
}

$delaySec = 6
$lastError = $null
for ($attempt = 1; $attempt -le $MaxAttempts; $attempt++) {
  try {
    $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 180 -MaximumRedirection 5
    if ($Mode -eq 'binary') {
      [IO.File]::WriteAllBytes($OutFile, $resp.Content)
    } else {
      [IO.File]::WriteAllText($OutFile, $resp.Content, (New-Object System.Text.UTF8Encoding($false)))
    }
    Write-Output ("OK {0} {1} (attempt {2})" -f [int]$resp.StatusCode, (Get-Item $OutFile).Length, $attempt)
    exit 0
  } catch {
    $lastError = $_.Exception.Message
    $isRate = $lastError -match 'Rate exceeded|503|Too Many Requests|429'
    if ($attempt -lt $MaxAttempts) {
      $wait = if ($isRate) { $delaySec } else { 3 }
      Write-Output ("RETRY {0}/{1}: {2} -> wait {3}s" -f $attempt, $MaxAttempts, $lastError.Substring(0, [Math]::Min(80, $lastError.Length)), $wait)
      Start-Sleep -Seconds $wait
      if ($isRate) { $delaySec = [Math]::Min(60, $delaySec * 2) }
    }
  }
}
Write-Output ("FAILED after {0} attempts: {1}" -f $MaxAttempts, $lastError)
exit 1
