const { hashFile, walkFiles } = require('./hasher');
const { loadBaseline } = require('./baseline');

function verifyIntegrity(targetDir, baselinePath, options = {}) {
  const ignore = options.ignore || ['baseline.csv', 'baseline.json'];
  const baseline = loadBaseline(baselinePath, targetDir);
  const currentFiles = walkFiles(targetDir, { ignore });

  const baselineMap = new Map();
  for (const entry of baseline.entries) {
    baselineMap.set(entry.path, entry);
  }

  const unchanged = [];
  const modified = [];
  const added = [];
  const deleted = [];
  const seen = new Set();

  for (const file of currentFiles) {
    seen.add(file.relativePath);
    const expected = baselineMap.get(file.relativePath);
    if (!expected) {
      const algo = baseline.algorithm || 'SHA256';
      added.push({
        path: file.relativePath,
        algorithm: algo.toUpperCase(),
        actualHash: hashFile(file.fullPath, algo),
      });
      continue;
    }

    const actualHash = hashFile(file.fullPath, expected.algorithm || 'sha256');
    if (actualHash === expected.hash) {
      unchanged.push({
        path: file.relativePath,
        algorithm: expected.algorithm,
        hash: actualHash,
      });
    } else {
      modified.push({
        path: file.relativePath,
        algorithm: expected.algorithm,
        expectedHash: expected.hash,
        actualHash,
      });
    }
  }

  for (const entry of baseline.entries) {
    if (!seen.has(entry.path)) {
      deleted.push({
        path: entry.path,
        algorithm: entry.algorithm,
        expectedHash: entry.hash,
      });
    }
  }

  const intact = modified.length === 0 && added.length === 0 && deleted.length === 0;
  return {
    checkedAt: new Date().toISOString(),
    targetDir,
    baselinePath,
    intact,
    summary: {
      totalBaseline: baseline.entries.length,
      totalCurrent: currentFiles.length,
      unchanged: unchanged.length,
      modified: modified.length,
      added: added.length,
      deleted: deleted.length,
    },
    unchanged,
    modified,
    added,
    deleted,
  };
}

module.exports = { verifyIntegrity };
