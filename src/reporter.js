function formatConsoleReport(result) {
  const lines = [
    '=== File Integrity Verification Report ===',
    `Checked At : ${result.checkedAt}`,
    `Status     : ${result.intact ? 'INTACT' : 'TAMPERING DETECTED'}`,
    `Unchanged  : ${result.summary.unchanged}`,
    `Modified   : ${result.summary.modified}`,
    `Added      : ${result.summary.added}`,
    `Deleted    : ${result.summary.deleted}`,
  ];

  if (result.modified.length > 0) {
    lines.push('\nModified Files:');
    for (const item of result.modified) {
      lines.push(`  [MODIFIED] ${item.path}`);
      lines.push(`    expected: ${item.expectedHash}`);
      lines.push(`    actual  : ${item.actualHash}`);
    }
  }
  if (result.added.length > 0) {
    lines.push('\nAdded Files:');
    for (const item of result.added) {
      lines.push(`  [ADDED]    ${item.path} (${item.actualHash})`);
    }
  }
  if (result.deleted.length > 0) {
    lines.push('\nDeleted Files:');
    for (const item of result.deleted) {
      lines.push(`  [DELETED]  ${item.path} (expected: ${item.expectedHash})`);
    }
  }

  return lines.join('\n');
}

function formatMarkdownReport(result) {
  const statusBadge = result.intact ? 'INTACT' : 'CHANGES DETECTED';
  const rows = [
    '# File Integrity Verification Report',
    '',
    `- **Checked At:** ${result.checkedAt}`,
    `- **Status:** ${statusBadge}`,
    `- **Baseline Files:** ${result.summary.totalBaseline}`,
    `- **Current Files:** ${result.summary.totalCurrent}`,
    '',
    '| Category | Count |',
    '| --- | ---: |',
    `| Unchanged | ${result.summary.unchanged} |`,
    `| Modified | ${result.summary.modified} |`,
    `| Added | ${result.summary.added} |`,
    `| Deleted | ${result.summary.deleted} |`,
  ];

  if (result.modified.length > 0) {
    rows.push('', '## Modified Files', '', '| Path | Expected Hash | Actual Hash |', '| --- | --- | --- |');
    for (const item of result.modified) {
      rows.push(`| \`${item.path}\` | \`${item.expectedHash}\` | \`${item.actualHash}\` |`);
    }
  }
  if (result.added.length > 0) {
    rows.push('', '## Added Files', '', '| Path | Hash |', '| --- | --- |');
    for (const item of result.added) {
      rows.push(`| \`${item.path}\` | \`${item.actualHash}\` |`);
    }
  }
  if (result.deleted.length > 0) {
    rows.push('', '## Deleted Files', '', '| Path | Expected Hash |', '| --- | --- |');
    for (const item of result.deleted) {
      rows.push(`| \`${item.path}\` | \`${item.expectedHash}\` |`);
    }
  }

  return `${rows.join('\n')}\n`;
}

function formatJsonReport(result) {
  return `${JSON.stringify(result, null, 2)}\n`;
}

module.exports = {
  formatConsoleReport,
  formatMarkdownReport,
  formatJsonReport,
};
