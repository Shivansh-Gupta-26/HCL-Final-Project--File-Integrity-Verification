param(
    [string]$TargetDir = "FIM_Lab",
    [string]$OutputPath = "FIM_Lab\baseline.csv",
    [ValidateSet("SHA256", "SHA512", "SHA1", "MD5")]
    [string]$Algorithm = "SHA256"
)

$ErrorActionPreference = "Stop"
$resolvedTarget = (Resolve-Path $TargetDir).Path
$resolvedOutput = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath)

$hashes = Get-ChildItem -Path $resolvedTarget -File -Recurse |
    Where-Object { $_.FullName -ne $resolvedOutput } |
    Get-FileHash -Algorithm $Algorithm |
    Select-Object Algorithm, Hash, Path

$hashes | Export-Csv -Path $resolvedOutput -NoTypeInformation -Encoding UTF8
Write-Host "Baseline generated with $($hashes.Count) files at $resolvedOutput" -ForegroundColor Green
