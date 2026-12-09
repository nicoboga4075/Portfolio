// Tells whether the Node.js CI passed on a commit: its last finished push run succeeded and its sonar job ran and passed (the SonarCloud quality gate). The deploys rely on it: the Netlify ignore command of netlify.toml cancels the production build of a commit that hasn't passed, and the workflows that deploy after the CI (azure-static-web-apps.yml, netlify-build.yml) stop on it.
// Usage: node .github/scripts/ci-passed.mjs [<sha>] [--run <run id>] [--netlify-ignore]; exit 0 when the CI passed, 1 otherwise; with --netlify-ignore the other way round, as Netlify reads it (exit 0 cancels the build), the commit being $COMMIT_REF and every build but a production one going on.
import { pathToFileURL } from 'node:url';

const WORKFLOW = '.github/workflows/node.js.yml';
// The GitHub API, fixed: never read from the environment, so no request goes to another host
const API = 'https://api.github.com';
// The shapes the arguments must have before they go into a URL: owner/name, a commit SHA, a run id
const REPO = /^[\w.-]+\/[\w.-]+$/;
const SHA = /^[0-9a-f]{7,40}$/i;
const RUN_ID = /^\d+$/;

// The repository as owner/name: GITHUB_REPOSITORY in GitHub Actions, REPOSITORY_URL on Netlify
export function repositoryOf(env) {
    if (env.GITHUB_REPOSITORY) return env.GITHUB_REPOSITORY;
    const match = /github\.com[/:]([^/]+\/[^/.]+)/.exec(env.REPOSITORY_URL ?? '');
    return match ? match[1] : null;
}

export async function ciPassed({ sha, runId, repo, token, fetchImpl = fetch }) {
    // An argument of another shape is refused before any request, each part of the path encoded
    if (!REPO.test(repo ?? '')) throw new Error(`invalid repository '${repo}'`);
    if (!SHA.test(sha ?? '')) throw new Error(`invalid commit '${sha}'`);
    if (runId && !RUN_ID.test(String(runId))) throw new Error(`invalid run id '${runId}'`);
    const [owner, name] = repo.split('/').map(encodeURIComponent);
    // A token that can't read the Actions of this public repository is dropped: the request is made again without it
    const get = async (path, query = {}) => {
        const url = new URL(`/repos/${owner}/${name}/actions/${path}`, API);
        for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
        const headers = { Accept: 'application/vnd.github+json' };
        let res = await fetchImpl(url.href, { headers: token ? { ...headers, Authorization: `Bearer ${token}` } : headers });
        if (!res.ok && token) res = await fetchImpl(url.href, { headers });
        if (!res.ok) throw new Error(`GitHub API ${path}: HTTP ${res.status}`);
        return res.json();
    };
    let run;
    if (runId) {
        run = await get(`runs/${encodeURIComponent(runId)}`);
    } else {
        const { workflow_runs: runs = [] } = await get('runs', { head_sha: sha, event: 'push', status: 'completed', per_page: '50' });
        run = runs.filter(r => r.path?.startsWith(WORKFLOW)).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        if (!run) return { passed: false, reason: `no finished Node.js CI run of ${sha}` };
    }
    if (run.conclusion !== 'success') return { passed: false, reason: `the Node.js CI of ${sha} ended in '${run.conclusion ?? 'nothing'}' (run ${run.id})` };
    const { jobs = [] } = await get(`runs/${encodeURIComponent(run.id)}/jobs`, { filter: 'latest', per_page: '100' });
    const sonar = jobs.find(job => job.name === 'sonar')?.conclusion;
    if (sonar !== 'success') return { passed: false, reason: `the sonar job of ${sha} ended in '${sonar ?? 'nothing'}' (run ${run.id})` };
    return { passed: true, reason: `the tests and SonarCloud passed on ${sha} (run ${run.id})` };
}

// Returns the exit code for these arguments and this environment
export async function main(args, env = process.env, fetchImpl = fetch) {
    const netlify = args.includes('--netlify-ignore');
    const runIndex = args.indexOf('--run');
    const runId = runIndex === -1 ? '' : args[runIndex + 1];
    const sha = args.find((arg, index) => !arg.startsWith('--') && (runIndex === -1 || index !== runIndex + 1)) || env.COMMIT_REF;
    // Netlify: a deploy preview or a branch deploy builds as before
    if (netlify && env.CONTEXT !== 'production') {
        console.log(`Netlify ${env.CONTEXT} build: not gated by the CI`);
        return 1;
    }
    let result;
    try {
        result = await ciPassed({ sha, runId, repo: repositoryOf(env), token: env.GH_TOKEN || env.GITHUB_API_TOKEN, fetchImpl });
    } catch (error) {
        // The CI can't be read: nothing is deployed
        result = { passed: false, reason: `the CI of ${sha} could not be read (${error.message})` };
    }
    if (netlify) {
        console.log(result.passed ? `Building: ${result.reason}` : `Build canceled: ${result.reason}`);
        return result.passed ? 1 : 0;
    }
    if (result.passed) console.log(result.reason);
    else console.log(`::error::Nothing deployed: ${result.reason}`);
    return result.passed ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    process.exitCode = await main(process.argv.slice(2));
}
