import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const FORBIDDEN_TERM = String.fromCharCode(115, 100, 101, 116);
const FORBIDDEN_REGEX = new RegExp(`\\b${FORBIDDEN_TERM}\\b|${FORBIDDEN_TERM}`, 'i');
const EXCLUDED_DIRS = new Set(['node_modules', 'playwright-report', 'test-results', '.git']);

function validateJsonFile(relPath, validator) {
  const fullPath = path.join(ROOT_DIR, relPath);
  assert.ok(fs.existsSync(fullPath), `Missing JSON file: ${relPath}`);
  const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  validator(parsed);
  console.log(`  [PASS] JSON validated: ${relPath}`);
}

function validateCsvFile(relPath, minDataRows) {
  const fullPath = path.join(ROOT_DIR, relPath);
  assert.ok(fs.existsSync(fullPath), `Missing CSV file: ${relPath}`);
  const lines = fs
    .readFileSync(fullPath, 'utf8')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  assert.ok(lines.length >= minDataRows + 1, `${relPath} must have >= ${minDataRows} data rows`);
  const headerCols = splitCsvLine(lines[0]).length;
  assert.ok(headerCols >= 3, `${relPath} must have >= 3 columns`);
  for (let i = 1; i < lines.length; i += 1) {
    const colCount = splitCsvLine(lines[i]).length;
    assert.equal(
      colCount,
      headerCols,
      `${relPath} row ${i + 1} column count mismatch: expected ${headerCols}, got ${colCount}`
    );
  }
  console.log(`  [PASS] CSV validated: ${relPath} (${lines.length - 1} rows)`);
}

function splitCsvLine(line) {
  const cols = [];
  let curr = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        curr += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        curr += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cols.push(curr);
      curr = '';
    } else {
      curr += ch;
    }
  }
  cols.push(curr);
  return cols;
}

function validateFeatureFile(relPath) {
  const fullPath = path.join(ROOT_DIR, relPath);
  assert.ok(fs.existsSync(fullPath), `Missing BDD feature file: ${relPath}`);
  const text = fs.readFileSync(fullPath, 'utf8');
  assert.match(text, /^Feature:/m, `${relPath} missing Feature: header`);
  assert.match(text, /Scenario(\s+Outline)?:/m, `${relPath} missing Scenario`);
  assert.match(text, /\bGiven\b/m, `${relPath} missing Given step`);
  assert.match(text, /\bWhen\b/m, `${relPath} missing When step`);
  assert.match(text, /\bThen\b/m, `${relPath} missing Then step`);
  console.log(`  [PASS] BDD feature validated: ${relPath}`);
}

function validateCiWorkflow(relPath) {
  const fullPath = path.join(ROOT_DIR, relPath);
  assert.ok(fs.existsSync(fullPath), `Missing CI workflow: ${relPath}`);
  const yaml = fs.readFileSync(fullPath, 'utf8');
  const requiredTokens = [
    'actions/checkout@v4',
    'actions/setup-node@v4',
    'actions/setup-java@v4',
    'typecheck',
    'db:reset',
    'playwright',
    'qa:summary',
    'GITHUB_STEP_SUMMARY',
    'upload-artifact@v4'
  ];
  for (const token of requiredTokens) {
    assert.ok(yaml.includes(token), `CI workflow ${relPath} missing required token: ${token}`);
  }
  assert.ok(
    yaml.includes('verify:all') || (yaml.includes('verify:db') && yaml.includes('verify:java')),
    `CI workflow ${relPath} must run verify:all or verify:db + verify:java`
  );
  console.log(`  [PASS] CI workflow validated: ${relPath}`);
}

function scanForbiddenTerminology(dir, hits = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (EXCLUDED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanForbiddenTerminology(fullPath, hits);
      continue;
    }
    if (entry.name.endsWith('.db') || entry.name.endsWith('.db-wal') || entry.name.endsWith('.db-shm')) {
      continue;
    }
    const content = fs.readFileSync(fullPath, 'utf8');
    if (FORBIDDEN_REGEX.test(content) || FORBIDDEN_REGEX.test(entry.name)) {
      hits.push(path.relative(ROOT_DIR, fullPath));
    }
  }
  return hits;
}

function main() {
  console.log('[1/4] Validating JSON & CSV datasets...');
  validateJsonFile('datasets/car_rental_cases.json', (data) => {
    const items = Array.isArray(data)
      ? data
      : data.cases ?? [
          ...(data.validBookings ?? []),
          ...(data.boundaryBookings ?? []),
          ...(data.negativeBookings ?? [])
        ];
    assert.ok(items.length >= 6, 'car_rental_cases.json must contain >= 6 cases');
  });
  validateCsvFile('datasets/car_rental_cases.csv', 3);
  validateJsonFile('datasets/lc_transactions.json', (data) => {
    const items = Array.isArray(data)
      ? data
      : data.cases ?? [
          ...(data.validCreationCases ?? []),
          ...(data.lifecycleCases ?? []),
          ...(data.invalidCreationCases ?? [])
        ];
    assert.ok(items.length >= 6, 'lc_transactions.json must contain >= 6 cases');
  });
  validateCsvFile('datasets/realpage_listings.csv', 3);
  validateJsonFile('datasets/rag_eval_cases.json', (data) => {
    assert.ok(Array.isArray(data.groundedCases) && data.groundedCases.length >= 3);
    assert.ok(Array.isArray(data.outOfScopeCases) && data.outOfScopeCases.length >= 2);
    assert.ok(Array.isArray(data.promptInjectionCases) && data.promptInjectionCases.length >= 2);
  });
  validateJsonFile('datasets/mcp_tool_cases.json', (data) => {
    const items = Array.isArray(data)
      ? data
      : data.cases ?? [
          ...(data.validToolCalls ?? []),
          ...(data.blockedToolCalls ?? []),
          ...(data.unknownToolCases ?? [])
        ];
    assert.ok(items.length >= 6, 'mcp_tool_cases.json must contain >= 6 cases');
  });
  validateJsonFile('datasets/postman_collection.json', (data) => {
    assert.ok(data.info && typeof data.info.name === 'string', 'Postman info.name required');
    assert.ok(Array.isArray(data.item) && data.item.length >= 4, 'Postman collection items required');
  });

  console.log('[2/4] Validating GitHub Actions CI workflow...');
  validateCiWorkflow('.github/workflows/qa-exam-ci.yml');

  console.log('[3/4] Validating BDD Gherkin feature files...');
  validateFeatureFile('solutions/bdd/car_rental_booking.feature');
  validateFeatureFile('solutions/bdd/lc_compliance.feature');

  console.log('[4/4] Checking workspace for forbidden role terminology (R4)...');
  const hits = scanForbiddenTerminology(ROOT_DIR);
  assert.equal(
    hits.length,
    0,
    `Forbidden role terminology found in: ${hits.join(', ')}`
  );
  console.log('  [PASS] Zero forbidden role terminology matches across workspace.');
  console.log('ALL CI & DATASET VERIFICATION CHECKS PASSED.');
}

main();
