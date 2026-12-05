import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const WORKSPACE_ROOT = process.cwd();

function splitSqlStatements(sqlText) {
  const withoutLineComments = sqlText
    .split(/\r?\n/)
    .map((line) => (line.trim().startsWith('--') ? '' : line))
    .join('\n');

  return withoutLineComments
    .split(';')
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

function extractQueryLabels(sqlText) {
  const labels = [];
  for (const line of sqlText.split(/\r?\n/)) {
    const m = line.match(/^--\s*QUERY:\s*(.+)$/);
    if (m) labels.push(m[1].trim());
  }
  return labels;
}

function initTempDbFromSql() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-exam-db-verify-'));
  const tempDbPath = path.join(tempDir, 'verify_exam.db');
  const db = new DatabaseSync(tempDbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');

  const schemaPath = path.join(WORKSPACE_ROOT, 'db', 'schema.sql');
  const seedPath = path.join(WORKSPACE_ROOT, 'db', 'seed.sql');
  assert.ok(fs.existsSync(schemaPath), `Missing schema file: ${schemaPath}`);
  assert.ok(fs.existsSync(seedPath), `Missing seed file: ${seedPath}`);

  db.exec(fs.readFileSync(schemaPath, 'utf8'));
  db.exec(fs.readFileSync(seedPath, 'utf8'));
  return { db, tempDir };
}

function runSqlFile(db, relPath) {
  const fullPath = path.join(WORKSPACE_ROOT, relPath);
  assert.ok(fs.existsSync(fullPath), `Missing SQL solution file: ${fullPath}`);

  const raw = fs.readFileSync(fullPath, 'utf8');
  const statements = splitSqlStatements(raw);
  const labels = extractQueryLabels(raw);
  assert.ok(statements.length > 0, `No SQL statements found in ${relPath}`);

  const results = [];
  for (let i = 0; i < statements.length; i += 1) {
    const label = labels[i] || `${relPath}#${i + 1}`;
    const rows = db.prepare(statements[i]).all();
    assert.ok(Array.isArray(rows) && rows.length > 0, `Expected non-empty rows for ${label}`);
    results.push({ label, rowCount: rows.length, rows });
    console.log(`  [PASS] ${label} -> ${rows.length} row(s)`);
  }
  return results;
}

function main() {
  // If default/configured DB exists, verify it is readable and populated
  const configuredDb = process.env.DB_PATH
    ? path.resolve(WORKSPACE_ROOT, process.env.DB_PATH)
    : path.join(WORKSPACE_ROOT, 'data', 'exam_practice.db');

  if (fs.existsSync(configuredDb)) {
    const liveCheckDb = new DatabaseSync(configuredDb);
    try {
      liveCheckDb.exec(
        'PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;'
      );
      const vehicleCount = liveCheckDb.prepare('SELECT COUNT(*) AS cnt FROM vehicles').get();
      assert.equal(vehicleCount.cnt, 4, 'Live DB should have 4 seeded vehicles');
      console.log(`[OK] Verified seeded DB at ${configuredDb}`);
    } finally {
      liveCheckDb.close();
    }
  }

  // Run all SQL solutions against an isolated, freshly seeded DB
  const { db, tempDir } = initTempDbFromSql();
  try {
    console.log('[1/3] Running solutions/sql/beginner_solutions.sql...');
    runSqlFile(db, 'solutions/sql/beginner_solutions.sql');

    console.log('[2/3] Running solutions/sql/intermediate_solutions.sql...');
    const intResults = runSqlFile(db, 'solutions/sql/intermediate_solutions.sql');
    const paymentReconcile = intResults.find((r) => r.label.startsWith('INT-SQL-04'));
    assert.ok(paymentReconcile, 'INT-SQL-04 result missing');
    assert.equal(
      paymentReconcile.rows[0].mismatched_count,
      0,
      'Confirmed bookings must match captured payments'
    );

    console.log('[3/3] Running solutions/sql/advanced_solutions.sql...');
    const advResults = runSqlFile(db, 'solutions/sql/advanced_solutions.sql');
    const compliance = advResults.find((r) => r.label.startsWith('ADV-SQL-02'));
    assert.ok(compliance, 'ADV-SQL-02 result missing');
    assert.equal(compliance.rows[0].kyc_violations, 0, 'Zero KYC violations allowed in seed');
    assert.equal(compliance.rows[0].missing_audit_trails, 0, 'Every LC must have audit logs');

    const bug204Sql = advResults.find((r) => r.label.startsWith('ADV-SQL-04'));
    assert.ok(bug204Sql, 'ADV-SQL-04 result missing');
    assert.equal(bug204Sql.rows[0].expected_total_inr, 6990, 'BK-1001 total must equal 6990');

    console.log('ALL SQL VERIFICATION CHECKS PASSED.');
  } finally {
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main();
