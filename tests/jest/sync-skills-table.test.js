// The hook .claude/hooks/sync-skills-table.mjs, copied into a temporary git repository with its own CLAUDE.md, package.json, .gitignore and skills, then run as Claude Code runs it (node, in its own process): nothing touches the real repository.
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const hooks = path.join(__dirname, '..', '..', '.claude', 'hooks');
const CATEGORY = 'CI/CD & Deployment';
let project;

const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(project, file)), { recursive: true });
    fs.writeFileSync(path.join(project, file), text);
};
const skill = (name, category) => write(`.claude/skills/${name}/SKILL.md`, `---\nname: ${name}\ndescription: Does ${name} - and more\n${category ? `metadata:\n  category: ${category}\n` : ''}---\n`);
const run = (...args) => spawnSync(process.execPath, [path.join(project, '.claude', 'hooks', 'sync-skills-table.mjs'), ...args], { cwd: project, encoding: 'utf8' });
const table = () => fs.readFileSync(path.join(project, 'CLAUDE.md'), 'utf8');

beforeEach(() => {
    project = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-skills-'));
    for (const file of ['sync-skills-table.mjs', 'git-commit.mjs']) write(`.claude/hooks/${file}`, fs.readFileSync(path.join(hooks, file), 'utf8'));
    write('CLAUDE.md', '# CLAUDE.md\n\n<!-- skills:start -->\n| Skill | Category | Use it to | Script |\n|---|---|---|---|\n<!-- skills:end -->\n');
    write('package.json', JSON.stringify({ scripts: { 'netlify:ops': 'node .claude/skills/netlify-ops/netlify-ops.mjs' } }));
    write('.gitignore', '.claude/skills/netlify-*/\n!.claude/skills/netlify-ops/\n');
    execFileSync('git', ['init', '-q'], { cwd: project });
});

afterEach(() => fs.rmSync(project, { recursive: true, force: true }));

test('a skill folder git ignores, such as a Netlify skill of netlify-cli without a category, stays out of the table', () => {
    skill('netlify-ops', CATEGORY);
    skill('netlify-functions', null);
    const result = run();
    expect(result.status).toBe(0);
    expect(table()).toContain(`| \`netlify-ops\` | ${CATEGORY} | Does netlify-ops | \`npm run netlify:ops\` |`);
    expect(table()).not.toContain('netlify-functions');
    expect(run('--check').status).toBe(0);
});

test('a skill of the project without a category still fails the check', () => {
    skill('netlify-ops', CATEGORY);
    skill('deploy', null);
    const result = run('--check');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Skills without a valid category: deploy');
});

test('outside a git repository, every skill folder is kept', () => {
    fs.rmSync(path.join(project, '.git'), { recursive: true, force: true });
    skill('netlify-functions', CATEGORY);
    expect(run().status).toBe(0);
    expect(table()).toContain('`netlify-functions`');
});

test('the category is read under metadata: only, quoted or not, tab-indented or with CRLF line endings', () => {
    write('.claude/skills/quoted/SKILL.md', `---\r\nname: quoted\r\ndescription: Does quoted - and more\r\nmetadata:\r\n\tauthor: me\r\n\tcategory: "${CATEGORY}"\r\n---\r\n`);
    write('.claude/skills/outside/SKILL.md', `---\nname: outside\ndescription: Does outside - and more\nmetadata:\n  author: me\ncategory: ${CATEGORY}\n---\n`);
    const result = run('--check');
    expect(result.stderr).toContain('Skills without a valid category: outside');
    expect(result.stderr).not.toContain('quoted');
});
