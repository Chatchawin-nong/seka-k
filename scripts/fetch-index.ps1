# Fetch the K (escalation factor) price indices, base year 2530 = 100, from the TPSO OpenAPI into data/k-index.js
# Works on Windows PowerShell 5.1 and PowerShell 7 (GitHub Actions). Keep this file ASCII only.
param([int]$RecentMonths = 0)   # 0 = every month since June 2545, the first month TPSO offers
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$api = 'https://index-api.tpso.go.th/OpenApi/K/Month'
$codes = 'I', 'C', 'M', 'S', 'G', 'A', 'E', 'F', 'AC', 'PVC', 'GIP', 'PE', 'W'
$file = Join-Path (Split-Path $PSScriptRoot -Parent) 'data/k-index.js'
New-Item -ItemType Directory -Force (Split-Path $file -Parent) | Out-Null
$inv = [Globalization.CultureInfo]::InvariantCulture

function Get-Index([int]$year, [int]$month) {
  $body = @{ year = $year; month = $month; type = 0; yearBase = 2530 } | ConvertTo-Json -Compress
  for ($try = 1; $try -le 3; $try++) {
    try {
      $r = Invoke-WebRequest -UseBasicParsing -Method Post -Uri $api -ContentType 'application/json' -Body $body -TimeoutSec 60
      $parsed = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json
      return @($parsed | ForEach-Object { $_ })
    } catch {
      if ($try -eq 3) { throw }
      Start-Sleep -Seconds (3 * $try)
    }
  }
}

# Values are stored as tenths (277.6 -> 2776) so the page can calculate with whole numbers only.
$rows = @{}
if ($RecentMonths -gt 0 -and (Test-Path $file)) {
  $old = [IO.File]::ReadAllText($file) -replace '^window\.K_INDEX=', '' -replace ';\s*$', '' | ConvertFrom-Json
  foreach ($p in $old.rows.PSObject.Properties) { $rows[$p.Name] = @($p.Value) }
}

$now = [DateTime]::UtcNow.AddHours(7)
$months = @()
for ($d = New-Object DateTime(2002, 6, 1); $d -le $now; $d = $d.AddMonths(1)) { $months += $d }
if ($RecentMonths -gt 0) { $months = @($months | Select-Object -Last $RecentMonths) }

foreach ($d in $months) {
  $key = '{0}-{1:00}' -f ($d.Year + 543), $d.Month
  $got = @{}
  foreach ($x in (Get-Index ($d.Year + 543) $d.Month)) {
    if ($null -eq $x.index -or [decimal]$x.index -le 0) { continue }
    if ([int]$x.yearBase -ne 2530 -or [int]$x.month -ne $d.Month -or [int]$x.year -ne ($d.Year + 543)) { throw "$key unexpected record returned" }
    $tenths = [decimal]$x.index * 10
    if ($tenths -ne [Math]::Truncate($tenths)) { throw "$key $($x.commodityCode) has more than 1 decimal: $($x.index)" }
    $got[[string]$x.commodityCode] = [int]$tenths
  }
  if ($got.Count -eq 0) { Write-Host "$key not published"; continue }
  $rows[$key] = @($codes | ForEach-Object { if ($got.ContainsKey($_)) { $got[$_] } else { 0 } })
  $missing = @($codes | Where-Object { -not $got.ContainsKey($_) })
  if ($missing.Count) { Write-Host "$key missing: $($missing -join ',')" }
  Start-Sleep -Milliseconds 60
}
if ($rows.Count -eq 0) { throw 'No index data.' }

$lines = foreach ($k in ($rows.Keys | Sort-Object)) { '"' + $k + '":[' + ($rows[$k] -join ',') + ']' }
$js = 'window.K_INDEX={"fetchedAt":"' + [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ', $inv) + '","codes":["' + ($codes -join '","') + '"],"rows":{' + "`n" + ($lines -join ",`n") + "`n}};`n"
[IO.File]::WriteAllText($file, $js, (New-Object Text.UTF8Encoding($false)))
Write-Host "Done: $($rows.Count) months"
