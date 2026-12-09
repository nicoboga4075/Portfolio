#!/usr/bin/env node
// PreToolUse hook (Bash / PowerShell): before a `git commit`, runs every lint script of npm run lint (HTML, CSS, JS/MTS, the TypeScript type check, PowerShell, Bash and workflows), all of them rather than stopping at the first failure, and blocks the commit (exit 2) on any error or warning.
import { spawnSync } from 'node:child_process';
import { hookCommand, isGitCommit } from './git-commit.mjs';

if (!isGitCommit(await hookCommand())) {
    process.exit(0);
}

// The scripts of package.json, the same as the CI runs, with --max-warnings 0 there
const lints = [
    ['HTML', 'npm run lint:html'],
    ['CSS', 'npm run lint:css'],
    ['JS / MTS', 'npm run lint:js'],
    ['TypeScript', 'npm run lint:ts'],
    ['PowerShell', 'npm run lint:ps'],
    ['Bash / workflows', 'npm run lint:sh'],
];

const failures = [];
for (const [name, cmd] of lints) {
    const run = spawnSync(cmd, { cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(), shell: true, encoding: 'utf8' });
    if (run.status !== 0) {
        const output = `${run.stdout ?? ''}${run.stderr ?? ''}`.split('\n').filter(line => !line.startsWith('npm notice')).join('\n').trim();
        failures.push(`── ${name} lint failed (${cmd}) ──\n${output}`);
    }
}

if (failures.length) {
    console.error(`Commit blocked: the lint must pass with no error and no warning.\n\n${failures.join('\n\n')}`);
    process.exit(2);
}
