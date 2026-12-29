const fs = require('fs');
const path = require('path');
const { normalizeAlgorithm, hashFile, walkFiles } = require('./hasher');

function csvEscape(value) {
  const str = String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

/**
 * Normalize legacy Windows absolute paths from PowerShell Get-FileHash CSV exports
 * to portable forward-slash paths relative to the scanned root directory name when possible.
 */
function normalizeBaselinePath(rawPath, rootDir) {
  const posix = String(rawPath).replace(/\\/g, '/');
  const rootName = path.basename(path.resolve(rootDir));
  const marker = `/${rootName}/`;
  const idx = posix.lastIndexOf(marker);
  if (idx !== -1) {
    return posix.slice(idx + marker.length);
  }
  if (path.isAbsolute(rawPath)) {
    return path.basename(posix);
  }
  return posix.replace(/^\.\//, '');
}

function createBaseline(targetDir, options = {}) {
  const algorithm = normalizeAlgorithm(options.algorithm || 'sha256');
  const ignore = options.ignore || ['baseline.csv', 'baseline.json'];
  const files = walkFiles(targetDir, { ignore });

  const entries = files.map((file) => {
    const stats = fs.statSync(file.fullPath);
    return {
      path: file.relativePath,
      algorithm: algorithm.toUpperCase(),
      hash: hashFile(file.fullPath, algorithm),
      size: stats.size,
      modifiedAt: stats.mtime.toISOString(),
    };
  });

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    algorithm: algorithm.toUpperCase(),
    root: path.basename(path.resolve(targetDir)),
    entries,
  };
}

function saveBaseline(baseline, outputPath) {
  const resolved = path.resolve(outputPath);
  const ext = path.extname(resolved).toLowerCase();
  fs.mkdirSync(path.dirname(resolved), { recursive: true });

  if (ext === '.csv') {
    const lines = ['"Algorithm","Hash","Path"'];
    for (const entry of baseline.entries) {
      lines.push(`${csvEscape(entry.algorithm)},${csvEscape(entry.hash)},${csvEscape(entry.path)}`);
    }
    fs.writeFileSync(resolved, `${lines.join('\n')}\n`, 'utf8');
  } else {
    fs.writeFileSync(resolved, `${JSON.stringify(baseline, null, 2)}\n`, 'utf8');
  }
  return resolved;
}

function loadBaseline(baselinePath, targetDir) {
  const resolved = path.resolve(baselinePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Baseline file not found: ${resolved}`);
  }
  const raw = fs.readFileSync(resolved, 'utf8').replace(/^\uFEFF/, '');
  const ext = path.extname(resolved).toLowerCase();

  if (ext === '.json') {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.entries)) {
      throw new Error('Invalid JSON baseline format: missing "entries" array.');
    }
    return {
      algorithm: parsed.algorithm || 'SHA256',
      entries: parsed.entries.map((e) => ({
        ...e,
        algorithm: String(e.algorithm || parsed.algorithm || 'SHA256').toUpperCase(),
        hash: String(e.hash).toUpperCase(),
        path: normalizeBaselinePath(e.path, targetDir),
      })),
    };
  }

  // CSV format (compatible with PowerShell Get-FileHash | Export-Csv)
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    throw new Error('Baseline CSV file is empty.');
  }
  const header = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const algoIdx = header.indexOf('algorithm');
  const hashIdx = header.indexOf('hash');
  const pathIdx = header.indexOf('path');
  if (hashIdx === -1 || pathIdx === -1) {
    throw new Error('Invalid CSV baseline: expected "Algorithm","Hash","Path" header columns.');
  }

  const entries = lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    return {
      algorithm: String(algoIdx !== -1 ? cols[algoIdx] : 'SHA256').toUpperCase(),
      hash: String(cols[hashIdx] || '').toUpperCase(),
      path: normalizeBaselinePath(cols[pathIdx] || '', targetDir),
    };
  });

  return {
    algorithm: entries[0]?.algorithm || 'SHA256',
    entries,
  };
}

module.exports = {
  parseCsvLine,
  normalizeBaselinePath,
  createBaseline,
  saveBaseline,
  loadBaseline,
};
