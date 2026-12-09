// .github/scripts/ci-passed.mjs: run without a browser, with a fetch answering from a table, so nothing reaches GitHub.
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const SHA = 'abcdef1234567890';
const load = () => import(pathToFileURL(path.join(__dirname, '..', '..', '.github', 'scripts', 'ci-passed.mjs')).href);
const run = (id, conclusion, extra = {}) => ({ id, conclusion, path: '.github/workflows/node.js.yml', created_at: '2026-12-09T10:00:00Z', ...extra });
// A GitHub expression as the workflow writes it, ${{ name }}
const expr = name => ['$', '{{ ', name, ' }}'].join('');
const jobs = sonar =>({ jobs: [{ name: 'jest', conclusion: 'success' }, ...(sonar ? [{ name: 'sonar', conclusion: sonar }] : [])] });

// A fetch answering the first key of answers the URL holds (null answers HTTP 500), recording every request
function fakeFetch(answers) {
    const calls = [];
    const fetchImpl = async (url, init) => {
        calls.push({ url, headers: init.headers });
        const key = Object.keys(answers).find(k => url.includes(k));
        const body = key === undefined ? null : answers[key];
        return { ok: body !== null, status: body === null ? 500 : 200, json: async () => body };
    };
    return { fetchImpl, calls };
}

// Runs main with these arguments and this environment, its output captured
async function main(args, env, answers) {
    const mod = await load();
    const { fetchImpl, calls } = fakeFetch(answers);
    const lines = [];
    // The script prints with console.log: swapped for the run, without naming it (no-console)
    const original = Object.getOwnPropertyDescriptor(console, 'log');
    Object.defineProperty(console, 'log', { ...original, value: line => lines.push(line) });
    try {
        const code = await mod.main(args, { GITHUB_REPOSITORY: 'owner/repo', GITHUB_API_URL: 'https://api.github.test', ...env }, fetchImpl);
        return { code, output: lines.join('\n'), calls };
    } finally {
        Object.defineProperty(console, 'log', original);
    }
}

test.describe('ci-passed.mjs', () => {
    test('passes when the run succeeded and its sonar job passed', async () => {
        const { code, output, calls } = await main([SHA, '--run', '42'], { GH_TOKEN: 'gh' }, { '/runs/42/jobs': jobs('success'), '/runs/42': run(42, 'success') });
        expect(code).toBe(0);
        expect(output).toContain('the tests and SonarCloud passed');
        expect(calls[0].url).toBe('https://api.github.com/repos/owner/repo/actions/runs/42');
        expect(calls[0].headers.Authorization).toBe('Bearer gh');
    });

    test('fails when a test failed', async () => {
        const { code, output } = await main([SHA, '--run', '42'], {}, { '/runs/42': run(42, 'failure') });
        expect(code).toBe(1);
        expect(output).toContain("::error::Nothing deployed: the Node.js CI of abcdef1234567890 ended in 'failure' (run 42)");
    });

    test('fails when the sonar job failed in a run that still succeeded (continue-on-error)', async () => {
        const { code, output } = await main([SHA, '--run', '42'], {}, { '/runs/42/jobs': jobs('failure'), '/runs/42': run(42, 'success') });
        expect(code).toBe(1);
        expect(output).toContain("the sonar job of abcdef1234567890 ended in 'failure'");
    });

    test('fails when the sonar job did not run', async () => {
        const { code, output } = await main([SHA, '--run', '42'], {}, { '/runs/42/jobs': jobs(null), '/runs/42': run(42, 'success') });
        expect(code).toBe(1);
        expect(output).toContain("ended in 'nothing'");
    });

    test('without a run id, reads the newest finished push run of the Node.js CI for the commit', async () => {
        const runs = { workflow_runs: [run(1, 'failure', { created_at: '2026-12-09T09:00:00Z' }), run(3, 'success', { path: '.github/workflows/codeql.yml', created_at: '2026-12-09T11:00:00Z' }), run(2, 'success')] };
        const { code, calls } = await main([SHA, '--run', ''], {}, { '/runs/2/jobs': jobs('success'), [`head_sha=${SHA}`]: runs });
        expect(code).toBe(0);
        expect(calls[0].url).toContain(`/actions/runs?head_sha=${SHA}&event=push&status=completed`);
        expect(calls[1].url).toContain('/runs/2/jobs');
    });

    test('fails when the commit has no finished run, and when the run has no conclusion', async () => {
        expect((await main([SHA], {}, { [`head_sha=${SHA}`]: {} })).output).toContain(`no finished Node.js CI run of ${SHA}`);
        expect((await main([SHA, '--run', '7'], {}, { '/runs/7': { id: 7 } })).output).toContain("ended in 'nothing'");
    });

    test('drops a token the API refuses, and fails when the API stays unreadable', async () => {
        const { calls } = await main([SHA, '--run', '42'], { GH_TOKEN: 'bad' }, {});
        expect(calls).toHaveLength(2);
        expect(calls[1].headers.Authorization).toBeUndefined();
        const { code, output } = await main([SHA, '--run', '42'], {}, {});
        expect(code).toBe(1);
        expect(output).toContain('could not be read (GitHub API runs/42: HTTP 500)');
    });

    test('asks only the GitHub API, whatever GITHUB_API_URL says, and refuses a repository, a commit or a run id of another shape before any request', async () => {
        const ok = { '/runs/42/jobs': jobs('success'), '/runs/42': run(42, 'success') };
        expect((await main([SHA, '--run', '42'], { GITHUB_API_URL: 'https://evil.test' }, ok)).calls[0].url).toMatch(/^https:\/\/api\.github\.com\//);
        for (const [args, env, reason] of [
            [[SHA, '--run', '42'], { GITHUB_REPOSITORY: 'owner/repo/../../users' }, "invalid repository 'owner/repo/../../users'"],
            [['../../users?x=', '--run', '42'], {}, "invalid commit '../../users?x='"],
            [[SHA, '--run', '42/../../x'], {}, "invalid run id '42/../../x'"]
        ]) {
            const { code, output, calls } = await main(args, env, ok);
            expect(code).toBe(1);
            expect(output).toContain(reason);
            expect(calls).toHaveLength(0);
        }
    });

    test('as the Netlify ignore command: cancels a production build unless the CI of COMMIT_REF passed', async () => {
        const env = { CONTEXT: 'production', COMMIT_REF: SHA, GITHUB_REPOSITORY: '', REPOSITORY_URL: 'https://github.com/owner/repo', GITHUB_API_URL: undefined, GITHUB_API_TOKEN: 'netlify' };
        const ok = { '/runs/2/jobs': jobs('success'), [`head_sha=${SHA}`]: { workflow_runs: [run(2, 'success')] } };
        const built = await main(['--netlify-ignore'], env, ok);
        expect(built.code).toBe(1);
        expect(built.output).toMatch(/^Building: /);
        expect(built.calls[0].url).toMatch(/^https:\/\/api\.github\.com\/repos\/owner\/repo\//);
        expect(built.calls[0].headers.Authorization).toBe('Bearer netlify');
        const canceled = await main(['--netlify-ignore'], env, { [`head_sha=${SHA}`]: {} });
        expect(canceled.code).toBe(0);
        expect(canceled.output).toMatch(/^Build canceled: /);
    });

    test('as the Netlify ignore command: builds a deploy preview without asking GitHub', async () => {
        const { code, output, calls } = await main(['--netlify-ignore'], { CONTEXT: 'deploy-preview' }, {});
        expect(code).toBe(1);
        expect(output).toContain('deploy-preview build: not gated');
        expect(calls).toHaveLength(0);
    });

    test('reads the repository from an SSH URL, and gives up on another host', async () => {
        const { repositoryOf } = await load();
        expect(repositoryOf({ REPOSITORY_URL: 'git@github.com:owner/repo.git' })).toBe('owner/repo');
        expect(repositoryOf({ REPOSITORY_URL: 'https://gitlab.com/owner/repo' })).toBeNull();
        expect(repositoryOf({})).toBeNull();
    });

    test('netlify-build.yml: checks the CI, then calls the build hook only for the head of main, and skips pull requests and [skip netlify]', () => {
        const yaml = require('js-yaml');
        const fs = require('node:fs');
        const root = path.join(__dirname, '..', '..');
        const workflow = yaml.load(fs.readFileSync(path.join(root, '.github', 'workflows', 'netlify-build.yml'), 'utf8'));
        const job = workflow.jobs.build;
        expect(workflow.on.workflow_run).toEqual({ workflows: ['Node.js CI'], types: ['completed'], branches: ['main'] });
        expect(job.if).toBe("github.event.workflow_run.event == 'push' && github.event.workflow_run.head_sha == github.sha && !contains(github.event.workflow_run.head_commit.message, '[skip netlify]')");
        expect(job.permissions).toEqual({ contents: 'read', actions: 'read' });
        const [checkout, check, hook] = job.steps;
        expect(checkout.with).toEqual({ 'sparse-checkout': '.github/scripts' });
        expect(job.env.SHA).toBe(expr('github.sha'));
        expect(check.run).toBe('node .github/scripts/ci-passed.mjs "$SHA" --run "$RUN_ID"');
        expect(hook.env.HOOK).toBe(expr('secrets.NETLIFY_BUILD_HOOK'));
        expect(hook.run).toContain('if [ "$head" != "$SHA" ]');
        expect(hook.run).toContain('trigger_branch=main');
        const toml = fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8');
        expect(toml).toContain('ignore = "node ./.github/scripts/ci-passed.mjs --netlify-ignore"');
    });
});
