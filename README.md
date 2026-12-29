# File Integrity Verification (FIM) Toolkit

A cross-platform **File Integrity Monitoring (FIM)** CLI toolkit built on zero-dependency Node.js (with companion Windows PowerShell scripts), originally created for the HCL Final Project.

## Features

- **Portable Baselines** — Generate SHA-256, SHA-512, SHA-1, or MD5 baselines in JSON or PowerShell-compatible CSV format.
- **Tamper Detection** — Detect **modified**, **added**, and **deleted** files against a saved baseline with CI-friendly exit codes (`0` = intact, `2` = changes detected).
- **Legacy Path Compatibility** — Automatically normalizes absolute Windows paths from `Get-FileHash | Export-Csv` snapshots such as `FIM_Lab/baseline.csv`.
- **Audit Reporting** — Output results in Console, JSON, or Markdown formats.
- **Continuous Watch Mode** — Poll a directory at a configurable interval and report drift in real time.
- **Ignore Patterns** — Exclude baseline files or glob suffixes (e.g., `*.log`).

## Project Structure

```text
├── bin/fim.js                  # CLI entrypoint (init, verify, report, watch)
├── src/
│   ├── hasher.js               # Hashing, ignore matching, deterministic file walk
│   ├── baseline.js             # CSV/JSON baseline creation, save, and portable loader
│   ├── verifier.js             # Baseline diff engine (unchanged/modified/added/deleted)
│   └── reporter.js             # Console, JSON, and Markdown report formatters
├── scripts/
│   ├── Generate-Baseline.ps1   # Windows PowerShell baseline generator
│   └── Verify-Integrity.ps1    # Windows PowerShell integrity verifier
├── tests/fim.test.js           # Unit & end-to-end CLI tests
└── FIM_Lab/                    # Original HCL lab files & snapshot baseline
```

## Quick Start

Requires **Node.js 18+**. No external dependencies to install.

```bash
# 1. Create a portable baseline
node bin/fim.js init FIM_Lab -o baseline.json

# 2. Verify integrity against a baseline
node bin/fim.js verify FIM_Lab -b baseline.json

# 3. Verify against the original HCL lab CSV snapshot
node bin/fim.js verify FIM_Lab -b FIM_Lab/baseline.csv

# 4. Generate a Markdown or JSON audit report
node bin/fim.js report FIM_Lab -b baseline.json -o reports/audit.md

# 5. Continuously watch a directory every 5 seconds
node bin/fim.js watch FIM_Lab -b baseline.json -i 5
```

## Windows PowerShell Lab Scripts

```powershell
.\scripts\Generate-Baseline.ps1 -TargetDir FIM_Lab -OutputPath FIM_Lab\baseline.csv
.\scripts\Verify-Integrity.ps1 -TargetDir FIM_Lab -BaselinePath FIM_Lab\baseline.csv
```

## Running Tests

```bash
npm test
```

## Exit Codes

| Code | Meaning |
| --- | --- |
| `0` | All files match the baseline |
| `1` | Runtime or usage error |
| `2` | Integrity mismatch (modified, added, or deleted files detected) |
