// .github/scripts/jira-ci.mjs: run without a browser, with a fetch answering from a preload file that records every request, so nothing reaches Jira or GitHub.
const { test, expect } = require('@playwright/test');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const script = path.join(__dirname, '..', '..', '.github', 'scripts', 'jira-ci.mjs');
const dirs = [];

const SUMMARY = 'CI failed on main: Node.js CI';
const ticket = (key, summary = SUMMARY) => ({ key, fields: { summary } });
const types = { issueTypes: [{ id: '1', name: 'Epic', subtask: false, hierarchyLevel: 1 }, { id: '2', name: 'Sous-tâche', subtask: true, hierarchyLevel: -1 }, { id: '3', name: 'Tâche', subtask: false, hierarchyLevel: 0 }] };
const jobs = { jobs: [{ name: 'build (lts/jod)', conclusion: 'success', steps: [] }, { name: 'jest', conclusion: 'failure', steps: [{ name: 'Checkout', conclusion: 'success' }, { name: 'Run tests', conclusion: 'failure' }] }, { name: 'sonar', conclusion: 'failure' }] };

// Runs the script for this conclusion; answers maps "METHOD path-fragment" to a body (null answers HTTP 500), the first key the request matches wins. Returns its output and the requests it sent.
function run(conclusion, answers) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jira-ci-'));
    dirs.push(dir);
    const log = path.join(dir, 'requests.json');
    fs.writeFileSync(path.join(dir, 'preload.mjs'), `import { appendFileSync } from 'node:fs';
const answers = ${JSON.stringify(answers)};
globalThis.fetch = async (url, init = {}) => {
    const method = init.method || 'GET';
    appendFileSync(${JSON.stringify(log)}, JSON.stringify({ method, url: String(url), headers: init.headers, body: init.body ? JSON.parse(init.body) : null }) + '\\n');
    const key = Object.keys(answers).find(k => { const [m, part] = k.split(' '); return m === method && String(url).includes(part); });
    const body = key === undefined ? {} : answers[key];
    return { ok: body !== null, status: body === null ? 500 : (body === 204 ? 204 : 200), json: async () => body, text: async () => 'failure' };
};
`);
    const env = {
        ...process.env,
        JIRA_BASE_URL: 'https://jira.test/ex/jira/cloud/', JIRA_USER: 'me@example.com', JIRA_API_TOKEN: 'secret',
        GH_TOKEN: 'gh', GITHUB_API_URL: 'https://api.github.test', GITHUB_REPOSITORY: 'owner/repo',
        WORKFLOW: 'Node.js CI', CONCLUSION: conclusion, RUN_ID: '42', RUN_URL: 'https://github.test/run/42',
        HEAD_SHA: 'abcdef1234567890', COMMIT_MESSAGE: '🐛 Fix the counter\n\nBody', ACTOR: 'dev'
    };
    delete env.JIRA_PROJECT;
    let output;
    let failed = false;
    try {
        output = execFileSync(process.execPath, ['--import', pathToFileURL(path.join(dir, 'preload.mjs')).href, script], { env, stdio: 'pipe' }).toString();
    } catch (error) {
        failed = true;
        output = String(error.stderr);
    }
    const requests = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : [];
    return { output, failed, requests };
}

const request = (requests, method, part) => requests.find(r => r.method === method && r.url.includes(part));
const texts = node => (node.text ? [node.text] : []).concat(...(node.content || []).map(texts));

test.describe('jira-ci', () => {
    test.afterAll(() => {
        for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true });
    });

    test('opens a task with the run, the commit and the failed jobs when no ticket is open', () => {
        const { output, requests } = run('failure', {
            'POST /search/jql': { issues: [ticket('PORTFOLIO-1', 'CI failed on main: Other')] },
            'GET /issuetypes': types,
            'GET /actions/runs/42/jobs': jobs,
            'POST /rest/api/3/issue': { key: 'PORTFOLIO-7' }
        });
        expect(output).toContain('Jira: created a ticket');
        const search = request(requests, 'POST', '/search/jql');
        expect(search.url).toBe('https://jira.test/ex/jira/cloud/rest/api/3/search/jql');
        expect(search.body.jql).toContain('project = "PORTFOLIO" AND labels = "ci-failure" AND statusCategory != Done');
        expect(search.headers.Authorization).toBe(`Basic ${Buffer.from('me@example.com:secret').toString('base64')}`);
        expect(request(requests, 'GET', '/actions/runs/42/jobs').headers.Authorization).toBe('Bearer gh');
        const created = requests.filter(r => r.method === 'POST' && r.url.endsWith('/rest/api/3/issue'))[0].body.fields;
        expect(created).toMatchObject({ project: { key: 'PORTFOLIO' }, issuetype: { id: '3' }, summary: SUMMARY, labels: ['ci-failure'] });
        const words = texts(created.description).join(' ');
        expect(words).toContain('Node.js CI failed on main at abcdef1: 🐛 Fix the counter (pushed by dev).');
        expect(words).toContain('https://github.test/run/42');
        expect(words).toContain('jest (step: Run tests)');
        expect(words).toContain('sonar');
        expect(words).not.toContain('build (lts/jod)');
    });

    test('comments the open ticket instead of opening a second one', () => {
        const { output, requests } = run('failure', {
            'POST /search/jql': { issues: [ticket('PORTFOLIO-3')] },
            'GET /actions/runs/42/jobs': null,
            'POST /comment': { id: '1' }
        });
        expect(output).toContain('Jira: commented the open ticket');
        expect(request(requests, 'POST', '/issue/PORTFOLIO-3/comment')).toBeTruthy();
        expect(requests.some(r => r.method === 'POST' && r.url.endsWith('/rest/api/3/issue'))).toBe(false);
        // The GitHub API answered 500: the comment still holds the run, without a list of jobs
        const words = texts(request(requests, 'POST', '/comment').body.body).join(' ');
        expect(words).toContain('https://github.test/run/42');
        expect(words).not.toContain('Failed jobs');
    });

    test('comments and closes the open ticket once the workflow passes again', () => {
        const { output, requests } = run('success', {
            'POST /search/jql': { issues: [ticket('PORTFOLIO-3')] },
            'POST /comment': { id: '1' },
            'GET /transitions': { transitions: [{ id: '11', to: { statusCategory: { key: 'indeterminate' } } }, { id: '31', to: { statusCategory: { key: 'done' } } }] },
            'POST /transitions': 204
        });
        expect(output).toContain('Jira: closed the open ticket');
        expect(texts(request(requests, 'POST', '/comment').body.body).join(' ')).toContain('Node.js CI passes again on main at abcdef1');
        expect(request(requests, 'POST', '/issue/PORTFOLIO-3/transitions').body).toEqual({ transition: { id: '31' } });
    });

    test('leaves the ticket open when no transition leads to done', () => {
        const { output, requests } = run('success', {
            'POST /search/jql': { issues: [ticket('PORTFOLIO-3')] },
            'POST /comment': { id: '1' },
            'GET /transitions': { transitions: [{ id: '11', to: { statusCategory: { key: 'indeterminate' } } }] }
        });
        expect(output).toContain('Jira: commented the open ticket, no transition to done');
        expect(request(requests, 'POST', '/transitions')).toBeUndefined();
    });

    test('does nothing on a green run when no ticket is open', () => {
        const { output, requests } = run('success', { 'POST /search/jql': { issues: [] } });
        expect(output).toContain('Jira: nothing to close');
        expect(requests).toHaveLength(1);
    });

    test('refuses an issue key that is not a Jira key, before it reaches a URL or the log', () => {
        const found = run('failure', { 'POST /search/jql': { issues: [ticket('../admin\nJira: forged')] } });
        expect(found.failed).toBe(true);
        expect(found.output).toContain('Jira answered an invalid issue key');
        expect(found.requests).toHaveLength(1);
        const created = run('failure', {
            'POST /search/jql': { issues: [] },
            'GET /issuetypes': types,
            'POST /rest/api/3/issue': { key: 'PORTFOLIO-7\nJira: forged' }
        });
        expect(created.failed).toBe(true);
        expect(created.output).toContain('Jira answered an invalid issue key');
    });

    test('fails with the Jira status when Jira refuses a call', () => {
        const { failed, output } = run('failure', { 'POST /search/jql': null });
        expect(failed).toBe(true);
        expect(output).toContain('Jira POST /search/jql: HTTP 500');
    });

    test('fails when the project has no standard issue type', () => {
        const { failed, output } = run('failure', {
            'POST /search/jql': { issues: [] },
            'GET /actions/runs/42/jobs': { jobs: [] },
            'GET /issuetypes': { issueTypes: [{ id: '1', name: 'Epic', subtask: false, hierarchyLevel: 1 }] }
        });
        expect(failed).toBe(true);
        expect(output).toContain('Jira project PORTFOLIO has no standard issue type');
    });
});
