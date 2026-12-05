import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const PORTAL_DIR = path.join(ROOT_DIR, 'portal');
const DIST_DIR = path.join(ROOT_DIR, 'dist-pages');
const FORBIDDEN_TERM = String.fromCharCode(115, 100, 101, 116);
const FORBIDDEN_REGEX = new RegExp(FORBIDDEN_TERM, 'i');

const LEVELS = [
  { key: 'beginner', dir: '01_beginner', label: 'Beginner', prefix: 'BEG' },
  { key: 'intermediate', dir: '02_intermediate', label: 'Intermediate', prefix: 'INT' },
  { key: 'advanced', dir: '03_advanced', label: 'Advanced', prefix: 'ADV' }
];

function readUtf8(relPath) {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

function parseExamSections(markdown) {
  const normalized = markdown.replace(/\r\n/g, '\n');
  const headingRegex = /^### `((?:BEG|INT|ADV)-[TP]-\d{2})` — (.+)$/gm;
  const matches = [...normalized.matchAll(headingRegex)];
  return matches.map((match, idx) => {
    const start = match.index + match[0].length;
    const end = idx + 1 < matches.length ? matches[idx + 1].index : normalized.length;
    let body = normalized.slice(start, end).trim();
    body = body.replace(/\n---\s*$/m, '').trim();
    return {
      id: match[1],
      title: match[2].trim(),
      markdown: body
    };
  });
}

function parseAnswerKey(markdown) {
  const sections = parseExamSections(markdown);
  const map = new Map();
  for (const sec of sections) {
    map.set(sec.id, sec);
  }
  return map;
}

function extractBacktickedPaths(text) {
  const paths = new Set();
  const matches = text.matchAll(/`([a-zA-Z0-9_./-]+\.(?:ts|js|mjs|sql|java|yml|yaml|json|csv|feature|md))`/g);
  for (const m of matches) {
    const candidate = m[1];
    if (fs.existsSync(path.join(ROOT_DIR, candidate)) && fs.statSync(path.join(ROOT_DIR, candidate)).isFile()) {
      paths.add(candidate);
    }
  }
  return [...paths];
}

function parseMarkdownTable(sectionText) {
  const lines = sectionText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|'));
  if (lines.length < 3) return { headers: [], rows: [] };
  const splitRow = (line) =>
    line
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim());
  const headers = splitRow(lines[0]);
  const rows = lines.slice(2).map((line) => {
    const cells = splitRow(line);
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = cells[i] ?? '';
    });
    return obj;
  });
  return { headers, rows };
}

function parseCoverageMatrix(markdown) {
  const normalized = markdown.replace(/\r\n/g, '\n');
  const sec1Start = normalized.indexOf('## 1. Master Skill');
  const sec2Start = normalized.indexOf('## 2. Edge-Case Matrix');
  const sec3Start = normalized.indexOf('## 3. Exam Inventory Summary');

  const sec1Text = sec1Start >= 0 ? normalized.slice(sec1Start, sec2Start > sec1Start ? sec2Start : undefined) : '';
  const sec2Text = sec2Start >= 0 ? normalized.slice(sec2Start, sec3Start > sec2Start ? sec3Start : undefined) : '';

  const skillTraceability = parseMarkdownTable(sec1Text).rows.map((r) => ({
    category: r['Source Category'] || '',
    facts: r['Grounded Facts, Metrics & Patterns'] || '',
    theoryItems: r['Theory Items'] || '',
    practicalItems: r['Practical Items'] || '',
    artifacts: r['Starter / Solution / Sandbox Artifacts'] || ''
  }));

  const edgeCases = parseMarkdownTable(sec2Text).rows.map((r) => ({
    id: (r['Edge-Case ID'] || '').replace(/`/g, ''),
    scenario: r['Scenario'] || '',
    examItems: r['Covered In Exam Items'] || '',
    solutionCoverage: r['Automated Solution Coverage'] || ''
  }));

  return { skillTraceability, edgeCases };
}

function collectFilesRecursive(relDir, filterFn) {
  const absDir = path.join(ROOT_DIR, relDir);
  if (!fs.existsSync(absDir)) return [];
  const results = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const rel = path.relative(ROOT_DIR, full).replace(/\\/g, '/');
        if (!filterFn || filterFn(rel)) {
          results.push(rel);
        }
      }
    }
  };
  walk(absDir);
  return results.sort();
}

function inferPracticalRunnerKind(taskId, text) {
  if (['BEG-P-03', 'INT-P-06', 'ADV-P-05'].includes(taskId)) return 'sql';
  if (['BEG-P-02', 'BEG-P-08', 'INT-P-03', 'INT-P-04', 'INT-P-05', 'INT-P-08', 'ADV-P-02', 'ADV-P-03', 'ADV-P-07'].includes(taskId)) {
    return 'sandbox';
  }
  if (/sql/i.test(text) && /SELECT\s/i.test(text)) return 'sql';
  return 'code';
}

function buildBundle() {
  const theoryQuestions = [];
  const practicalTasks = [];

  for (const lvl of LEVELS) {
    const theoryMd = readUtf8(`exam/${lvl.dir}/THEORY_EXAM.md`);
    const practicalMd = readUtf8(`exam/${lvl.dir}/PRACTICAL_EXAM.md`);
    const answerKeyMd = readUtf8(`exam/${lvl.dir}/ANSWER_KEY.md`);
    const answerMap = parseAnswerKey(answerKeyMd);

    const parsedTheory = parseExamSections(theoryMd);
    assert.equal(parsedTheory.length, 15, `Expected 15 theory questions for ${lvl.key}, got ${parsedTheory.length}`);
    for (const q of parsedTheory) {
      const ans = answerMap.get(q.id);
      assert.ok(ans && ans.markdown.length > 0, `Missing ANSWER_KEY entry for ${q.id}`);
      theoryQuestions.push({
        id: q.id,
        level: lvl.key,
        levelLabel: lvl.label,
        points: 2,
        title: q.title,
        promptMarkdown: q.markdown,
        answerKeyTitle: ans.title,
        answerKeyMarkdown: ans.markdown
      });
    }

    const parsedPractical = parseExamSections(practicalMd);
    assert.equal(parsedPractical.length, 8, `Expected 8 practical tasks for ${lvl.key}, got ${parsedPractical.length}`);
    for (const p of parsedPractical) {
      const ans = answerMap.get(p.id);
      assert.ok(ans && ans.markdown.length > 0, `Missing ANSWER_KEY entry for ${p.id}`);
      const linkedPaths = extractBacktickedPaths(`${p.markdown}\n${ans.markdown}`);
      const starterFiles = linkedPaths.filter((fp) => fp.startsWith('practice-starter/'));
      const solutionFiles = linkedPaths.filter(
        (fp) => fp.startsWith('solutions/') || fp.startsWith('.github/')
      );
      const datasetFiles = linkedPaths.filter((fp) => fp.startsWith('datasets/'));
      practicalTasks.push({
        id: p.id,
        level: lvl.key,
        levelLabel: lvl.label,
        points: 5,
        title: p.title,
        runnerKind: inferPracticalRunnerKind(p.id, `${p.title}\n${p.markdown}`),
        promptMarkdown: p.markdown,
        starterFiles,
        solutionFiles,
        datasetFiles,
        answerKeyTitle: ans.title,
        answerKeyMarkdown: ans.markdown
      });
    }
  }

  assert.equal(theoryQuestions.length, 45, 'Expected 45 total theory questions');
  assert.equal(practicalTasks.length, 24, 'Expected 24 total practical tasks');

  const files = {};
  const sourcePaths = [
    ...collectFilesRecursive('datasets'),
    ...collectFilesRecursive('practice-starter'),
    ...collectFilesRecursive('solutions', (rel) => !rel.endsWith('.class')),
    '.github/workflows/qa-exam-ci.yml'
  ];
  for (const rel of sourcePaths) {
    if (fs.existsSync(path.join(ROOT_DIR, rel))) {
      files[rel] = readUtf8(rel);
    }
  }

  const coverageMatrix = parseCoverageMatrix(readUtf8('COVERAGE_MATRIX.md'));

  return {
    meta: {
      title: 'QA Automation Engineer — Practice Exam Portal',
      totalItems: theoryQuestions.length + practicalTasks.length,
      totalTheory: theoryQuestions.length,
      totalPractical: practicalTasks.length,
      maxScore: theoryQuestions.length * 2 + practicalTasks.length * 5,
      perLevelMaxScore: 70,
      generatedAt: new Date().toISOString()
    },
    levels: LEVELS,
    theoryQuestions,
    practicalTasks,
    coverageMatrix,
    files
  };
}

function copyDirFiles(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirFiles(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function verifyDistClean(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      verifyDistClean(fullPath);
    } else {
      const content = fs.readFileSync(fullPath, 'utf8');
      assert.equal(
        FORBIDDEN_REGEX.test(content),
        false,
        `Forbidden terminology detected in dist-pages artifact: ${path.relative(ROOT_DIR, fullPath)}`
      );
    }
  }
}

function main() {
  assert.ok(fs.existsSync(PORTAL_DIR), 'portal/ directory is missing');
  const sqlWasmJs = path.join(ROOT_DIR, 'node_modules/sql.js/dist/sql-wasm.js');
  const sqlWasmBin = path.join(ROOT_DIR, 'node_modules/sql.js/dist/sql-wasm.wasm');
  assert.ok(fs.existsSync(sqlWasmJs), 'Missing sql-wasm.js; run npm install sql.js');
  assert.ok(fs.existsSync(sqlWasmBin), 'Missing sql-wasm.wasm; run npm install sql.js');

  const bundle = buildBundle();

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST_DIR, 'data'), { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, 'db'), { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, 'vendor'), { recursive: true });

  copyDirFiles(PORTAL_DIR, DIST_DIR);
  fs.copyFileSync(path.join(ROOT_DIR, 'db/schema.sql'), path.join(DIST_DIR, 'db/schema.sql'));
  fs.copyFileSync(path.join(ROOT_DIR, 'db/seed.sql'), path.join(DIST_DIR, 'db/seed.sql'));
  fs.copyFileSync(sqlWasmJs, path.join(DIST_DIR, 'vendor/sql-wasm.js'));
  fs.copyFileSync(sqlWasmBin, path.join(DIST_DIR, 'vendor/sql-wasm.wasm'));
  fs.writeFileSync(path.join(DIST_DIR, '.nojekyll'), '');
  fs.writeFileSync(path.join(DIST_DIR, 'data/exam_bundle.json'), JSON.stringify(bundle, null, 2));

  verifyDistClean(DIST_DIR);
  console.log(
    `[build:pages] Built dist-pages/ cleanly: ${bundle.meta.totalTheory} theory + ${bundle.meta.totalPractical} practical (${bundle.meta.maxScore} pts), ${Object.keys(bundle.files).length} bundled files.`
  );
}

main();
