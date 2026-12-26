import { spawnSync } from 'node:child_process';

const files = ['tests/smoke.ts', 'tests/mcp.ts', 'tests/agent.ts', 'tests/enterprise.ts'];
for (const file of files) {
  console.log(`\n▶ Running ${file}...`);
  const res = spawnSync(process.execPath, [file], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: 'memory' },
  });
  if (res.status !== 0) process.exit(res.status ?? 1);
}
console.log('\n✓ All test suites passed');
