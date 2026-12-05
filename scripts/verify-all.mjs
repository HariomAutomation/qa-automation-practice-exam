import { execSync } from 'node:child_process';

const STEPS = [
  { label: '1/6 TypeScript Typecheck', cmd: 'npm run typecheck' },
  { label: '2/6 Database Reset', cmd: 'npm run db:reset' },
  { label: '3/6 SQL Reference Solutions Verification', cmd: 'node scripts/verify-db.mjs' },
  { label: '4/6 Core Java & Selenium Verification', cmd: 'bash scripts/verify-java.sh' },
  { label: '5/6 CI Workflow, Datasets & R4 Terminology Check', cmd: 'node scripts/verify-ci-and-datasets.mjs' },
  { label: '6/6 Full Playwright Reference Solution Suite', cmd: 'npm test' }
];

function cleanLocalEnv() {
  const env = { ...process.env };
  delete env.http_proxy;
  delete env.https_proxy;
  delete env.HTTP_PROXY;
  delete env.HTTPS_PROXY;
  delete env.ALL_PROXY;
  delete env.all_proxy;
  return env;
}

function main() {
  const execEnv = cleanLocalEnv();
  for (const step of STEPS) {
    console.log(`\n=== ${step.label} ===`);
    execSync(step.cmd, { stdio: 'inherit', cwd: process.cwd(), env: execEnv });
  }
  console.log('\nALL GATE 1 VERIFICATION STEPS PASSED.');
}

main();
