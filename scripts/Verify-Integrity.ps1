param(
    [string]$TargetDir = "FIM_Lab",
    [string]$BaselinePath = "FIM_Lab\baseline.csv"
)

$ErrorActionPreference = "Stop"
$baseline = Import-Csv -Path $BaselinePath
$expectedMap = @{}
foreach ($row in $baseline) {
    $expectedMap[$row.Path] = $row
}

$currentFiles = Get-ChildItem -Path (Resolve-Path $TargetDir).Path -File -Recurse |
    Where-Object { $_.FullName -ne (Resolve-Path $BaselinePath).Path }

$seen = @{}
$changes = 0

foreach ($file in $currentFiles) {
    $seen[$file.FullName] = $true
    if (-not $expectedMap.ContainsKey($file.FullName)) {
        Write-Host "[ADDED]    $($file.FullName)" -ForegroundColor Yellow
        $changes++
        continue
    }
    $expected = $expectedMap[$file.FullName]
    $actual = (Get-FileHash -Path $file.FullName -Algorithm $expected.Algorithm).Hash
    if ($actual -ne $expected.Hash) {
        Write-Host "[MODIFIED] $($file.FullName)" -ForegroundColor Red
        Write-Host "  expected: $($expected.Hash)"
        Write-Host "  actual  : $actual"
        $changes++
    }
}

foreach ($entry in $baseline) {
    if (-not $seen.ContainsKey($entry.Path)) {
        Write-Host "[DELETED]  $($entry.Path)" -ForegroundColor Magenta
        $changes++
    }
}

if ($changes -eq 0) {
    Write-Host "Integrity check PASSED: all files match the baseline." -ForegroundColor Green
    exit 0
} else {
    Write-Host "Integrity check FAILED: $changes change(s) detected." -ForegroundColor Red
    exit 2
}
