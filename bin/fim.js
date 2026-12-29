#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { createBaseline, saveBaseline } = require('../src/baseline');
const { verifyIntegrity } = require('../src/verifier');
const {
  formatConsoleReport,
  formatJsonReport,
  formatMarkdownReport,
} = require('../src/reporter');

function parseArgs(argv) {
  const args = argv.slice(2);
  const command = args[0] || 'help';
  const positional = [];
  const flags = {};

  for (let i = 1; i < args.length; i++) {
    const token = args[i];
    if (token === '-o' || token === '--output') {
      flags.output = args[++i];
    } else if (token === '-b' || token === '--baseline') {
      flags.baseline = args[++i];
    } else if (token === '-a' || token === '--algorithm') {
      flags.algorithm = args[++i];
    } else if (token === '-f' || token === '--format') {
      flags.format = args[++i];
    } else if (token === '-i' || token === '--interval') {
      flags.interval = Number(args[++i]);
    } else if (token === '--ignore') {
      flags.ignore = (args[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
    } else {
      positional.push(token);
    }
  }

  return { command, positional, flags };
}

function printHelp() {
  console.log(`
File Integrity Monitoring (FIM) CLI

Usage:
  fim init <dir> [-o baseline.json|baseline.csv] [-a sha256|sha512] [--ignore a,b]
  fim verify <dir> -b <baseline> [-f console|json|markdown] [--ignore a,b]
  fim report <dir> -b <baseline> -o <report.json|report.md> [-f json|markdown]
  fim watch <dir> -b <baseline> [-i seconds] [--ignore a,b]
`.trim());
}

function formatByType(result, format = 'console') {
  const lower = String(format).toLowerCase();
  if (lower === 'json') return formatJsonReport(result);
  if (lower === 'markdown' || lower === 'md') return formatMarkdownReport(result);
  return formatConsoleReport(result);
}

function main() {
  const { command, positional, flags } = parseArgs(process.argv);

  try {
    if (command === 'help' || command === '--help' || command === '-h') {
      printHelp();
      return;
    }

    const targetDir = positional[0] || '.';
    const ignore = flags.ignore || ['baseline.csv', 'baseline.json'];

    if (command === 'init') {
      const output = flags.output || path.join(targetDir, 'baseline.json');
      const baseline = createBaseline(targetDir, {
        algorithm: flags.algorithm || 'sha256',
        ignore,
      });
      const savedPath = saveBaseline(baseline, output);
      console.log(`Baseline created (${baseline.entries.length} files, ${baseline.algorithm}): ${savedPath}`);
      return;
    }

    if (command === 'verify') {
      const baselinePath = flags.baseline || path.join(targetDir, 'baseline.csv');
      const result = verifyIntegrity(targetDir, baselinePath, { ignore });
      console.log(formatByType(result, flags.format || 'console'));
      process.exitCode = result.intact ? 0 : 2;
      return;
    }

    if (command === 'report') {
      const baselinePath = flags.baseline || path.join(targetDir, 'baseline.csv');
      const output = flags.output || 'integrity-report.md';
      const inferredFormat = path.extname(output).toLowerCase() === '.json' ? 'json' : 'markdown';
      const result = verifyIntegrity(targetDir, baselinePath, { ignore });
      const content = formatByType(result, flags.format || inferredFormat);
      fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
      fs.writeFileSync(path.resolve(output), content, 'utf8');
      console.log(`Integrity report written to: ${path.resolve(output)}`);
      process.exitCode = result.intact ? 0 : 2;
      return;
    }

    if (command === 'watch') {
      const baselinePath = flags.baseline || path.join(targetDir, 'baseline.csv');
      const intervalSec = Math.max(1, flags.interval || 5);
      console.log(`Watching "${targetDir}" every ${intervalSec}s (Ctrl+C to stop)...`);

      const runCheck = () => {
        const result = verifyIntegrity(targetDir, baselinePath, { ignore });
        console.log(
          `[${result.checkedAt}] ${result.intact ? 'INTACT' : 'ALERT'} ` +
            `(unchanged=${result.summary.unchanged}, modified=${result.summary.modified}, ` +
            `added=${result.summary.added}, deleted=${result.summary.deleted})`
        );
      };

      runCheck();
      setInterval(runCheck, intervalSec * 1000);
      return;
    }

    throw new Error(`Unknown command "${command}". Run "fim help" for usage.`);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main();
}

module.exports = { parseArgs };
