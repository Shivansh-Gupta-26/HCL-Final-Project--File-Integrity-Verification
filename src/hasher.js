const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SUPPORTED_ALGORITHMS = new Set(['sha256', 'sha512', 'sha1', 'md5']);

function normalizeAlgorithm(algorithm = 'sha256') {
  const lower = String(algorithm).toLowerCase().replace('-', '');
  if (!SUPPORTED_ALGORITHMS.has(lower)) {
    throw new Error(
      `Unsupported hash algorithm "${algorithm}". Supported: ${Array.from(SUPPORTED_ALGORITHMS).join(', ')}`
    );
  }
  return lower;
}

function hashFile(filePath, algorithm = 'sha256') {
  const algo = normalizeAlgorithm(algorithm);
  const content = fs.readFileSync(filePath);
  return crypto.createHash(algo).update(content).digest('hex').toUpperCase();
}

function shouldIgnore(relativePosixPath, ignorePatterns = []) {
  const base = path.posix.basename(relativePosixPath);
  return ignorePatterns.some((pattern) => {
    const trimmed = pattern.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('*.')) {
      return base.toLowerCase().endsWith(trimmed.slice(1).toLowerCase());
    }
    return relativePosixPath === trimmed || base === trimmed || relativePosixPath.startsWith(`${trimmed}/`);
  });
}

function walkFiles(rootDir, options = {}) {
  const resolvedRoot = path.resolve(rootDir);
  if (!fs.existsSync(resolvedRoot)) {
    throw new Error(`Target directory does not exist: ${resolvedRoot}`);
  }
  const ignore = options.ignore || [];
  const results = [];

  function visit(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      const rel = path.relative(resolvedRoot, fullPath).split(path.sep).join('/');
      if (shouldIgnore(rel, ignore)) continue;
      if (entry.isDirectory()) {
        visit(fullPath);
      } else if (entry.isFile()) {
        results.push({ fullPath, relativePath: rel });
      }
    }
  }

  visit(resolvedRoot);
  return results.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

module.exports = {
  SUPPORTED_ALGORITHMS,
  normalizeAlgorithm,
  hashFile,
  shouldIgnore,
  walkFiles,
};
