const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const { normalizeAlgorithm, hashFile, shouldIgnore, walkFiles } = require('../src/hasher');
const {
  parseCsvLine,
  normalizeBaselinePath,
  createBaseline,
  saveBaseline,
  loadBaseline,
} = require('../src/baseline');
const { verifyIntegrity } = require('../src/verifier');
const {
  formatConsoleReport,
  formatJsonReport,
  formatMarkdownReport,
} = require('../src/reporter');

let tmpDir;
let labDir;

before(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fim-test-'));
  labDir = path.join(tmpDir, 'FIM_Lab');
  fs.mkdirSync(path.join(labDir, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(labDir, 'config.txt'), 'port=8080\n', 'utf8');
  fs.writeFileSync(path.join(labDir, 'sub', 'notes.txt'), 'alpha\n', 'utf8');
});

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('FIM core module tests', () => {
  it('normalizes supported algorithms and rejects unsupported ones', () => {
    assert.equal(normalizeAlgorithm('SHA-256'), 'sha256');
    assert.equal(normalizeAlgorithm('sha512'), 'sha512');
    assert.throws(() => normalizeAlgorithm('crc32'), /Unsupported hash algorithm/);
  });

  it('matches ignore patterns accurately', () => {
    assert.equal(shouldIgnore('baseline.csv', ['baseline.csv']), true);
    assert.equal(shouldIgnore('logs/debug.log', ['*.log']), true);
    assert.equal(shouldIgnore('config.txt', ['*.log', 'baseline.csv']), false);
  });

  it('normalizes legacy Windows absolute baseline paths to portable relative paths', () => {
    const winPath = 'C:\\Users\\shiva\\Projects\\HCL Project\\FIM_Lab\\config.txt';
    assert.equal(normalizeBaselinePath(winPath, labDir), 'config.txt');
    assert.equal(normalizeBaselinePath('sub/notes.txt', labDir), 'sub/notes.txt');
  });

  it('parses quoted CSV rows correctly', () => {
    const cols = parseCsvLine('"SHA256","ABC123","dir\\file,name.txt"');
    assert.deepEqual(cols, ['SHA256', 'ABC123', 'dir\\file,name.txt']);
  });

  it('walks files deterministically in sorted relative order', () => {
    const files = walkFiles(labDir);
    assert.deepEqual(files.map((f) => f.relativePath), ['config.txt', 'sub/notes.txt']);
  });

  it('creates, saves, loads JSON & CSV baselines and detects tampering', () => {
    const baseline = createBaseline(labDir, { algorithm: 'sha256' });
    assert.equal(baseline.entries.length, 2);

    const jsonPath = path.join(tmpDir, 'baseline.json');
    const csvPath = path.join(tmpDir, 'baseline.csv');
    saveBaseline(baseline, jsonPath);
    saveBaseline(baseline, csvPath);

    const loadedCsv = loadBaseline(csvPath, labDir);
    assert.equal(loadedCsv.entries.length, 2);

    // Clean check passes
    const clean = verifyIntegrity(labDir, jsonPath);
    assert.equal(clean.intact, true);
    assert.equal(clean.summary.unchanged, 2);
    assert.ok(formatConsoleReport(clean).includes('INTACT'));

    // Mutate directory: modify one file, add one file, delete one file
    const workDir = path.join(tmpDir, 'mutated');
    fs.cpSync(labDir, workDir, { recursive: true });
    fs.writeFileSync(path.join(workDir, 'config.txt'), 'port=9999\n', 'utf8');
    fs.writeFileSync(path.join(workDir, 'rogue.txt'), 'unexpected\n', 'utf8');
    fs.rmSync(path.join(workDir, 'sub', 'notes.txt'));

    const tampered = verifyIntegrity(workDir, jsonPath);
    assert.equal(tampered.intact, false);
    assert.equal(tampered.summary.modified, 1);
    assert.equal(tampered.summary.added, 1);
    assert.equal(tampered.summary.deleted, 1);

    const md = formatMarkdownReport(tampered);
    assert.ok(md.includes('## Modified Files'));
    assert.ok(md.includes('rogue.txt'));
    assert.ok(md.includes('sub/notes.txt'));

    const parsedJson = JSON.parse(formatJsonReport(tampered));
    assert.equal(parsedJson.summary.modified, 1);

    // Verify hashFile directly matches uppercase SHA-256 length
    assert.equal(hashFile(path.join(labDir, 'config.txt')).length, 64);
  });

  it('runs end-to-end CLI init, verify, and report commands', () => {
    const cli = path.resolve(__dirname, '..', 'bin', 'fim.js');
    const outBaseline = path.join(tmpDir, 'cli-baseline.json');
    const outReport = path.join(tmpDir, 'cli-report.md');

    execFileSync(process.execPath, [cli, 'init', labDir, '-o', outBaseline], { encoding: 'utf8' });
    const verifyOut = execFileSync(process.execPath, [cli, 'verify', labDir, '-b', outBaseline], {
      encoding: 'utf8',
    });
    assert.ok(verifyOut.includes('INTACT'));

    execFileSync(process.execPath, [cli, 'report', labDir, '-b', outBaseline, '-o', outReport], {
      encoding: 'utf8',
    });
    assert.ok(fs.existsSync(outReport));
  });

  it('can load and parse the repository FIM_Lab/baseline.csv snapshot', () => {
    const repoLab = path.resolve(__dirname, '..', 'FIM_Lab');
    const repoBaseline = path.join(repoLab, 'baseline.csv');
    const result = verifyIntegrity(repoLab, repoBaseline);
    assert.equal(result.summary.totalBaseline, 3);
    assert.equal(result.summary.totalCurrent, 3);
  });
});
