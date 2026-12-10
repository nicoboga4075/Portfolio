// Tells whether the Node.js CI passed on a commit: its last finished push run succeeded, or failed on the macOS job alone, and its sonar job ran and passed (the SonarCloud quality gate). The deploys rely on it: the Netlify ignore command of netlify.toml cancels the production build of a commit that hasn't passed, and the workflows that deploy after the CI (azure-static-web-apps.yml, netlify-build.yml) stop on it.
// Usage: node .github/scripts/ci-passed.mjs [<sha>] [--run <run id>] [--netlify-ignore]; exit 0 when the CI passed, 1 otherwise; with --netlify-ignore the other way round, as Netlify reads it (exit 0 cancels the build), the commit being $COMMIT_REF and every build but a production one going on.
import { pathToFileURL } from 'node:url';

const WORKFLOW = '.github/workflows/node.js.yml';
// The GitHub API, fixed: never read from the environment, so no request goes to another host
const API = 'https://api.github.com';
// The repository whose CI is read, fixed: the deploys of this site only ever ask about this one, and nothing read from the environment goes into the URL (SonarCloud S8476)
const OWNER = 'nicoboga4075';
const NAME = 'Portfolio';
// The shapes the arguments must have before they go into a URL: a commit SHA, a run id
const SHA = /^[0-9a-f]{7,40}$/i;
const RUN_ID = /^\d+$/;
// The conclusions GitHub gives a run or a job: only these words are printed, never the text of the API answer (log injection, SonarCloud S5145)
const CONCLUSIONS = ['success', 'failure', 'cancelled', 'skipped', 'timed_out', 'action_required', 'neutral', 'stale', 'startup_failure'];
const conclusionOf = value => CONCLUSIONS.find(known => known === value) ?? 'nothing';
// The job a deploy can do without: cross-os on macOS, the runner GitHub Free has the fewest of (a job no runner took is cancelled after 15 minutes); it still shows red in the run, and every other job must have passed
const OPTIONAL_JOB = 'cross-os (macos-';
const isOptional = job => String(job.name ?? '').startsWith(OPTIONAL_JOB);
// The run conclusions that job alone can cause
const OPTIONAL_FAILURES = new Set(['failure', 'cancelled', 'timed_out']);

export async function ciPassed({ sha, runId, token, fetchImpl = fetch }) {
    // An argument of another shape is refused before any request, without printing it (log injection)
    if (!SHA.test(sha ?? '')) throw new Error('invalid commit');
    if (runId && !RUN_ID.test(String(runId))) throw new Error('invalid run id');
    // Then only their allowed characters go on, into the URL and the logs
    const commit = sha.replace(/[^0-9a-f]/gi, '');
    const runNumber = String(runId ?? '').replace(/\D/g, '');
    // A token that can't read the Actions of this public repository is dropped: the request is made again without it
    const get = async (path, query = {}) => {
        const url = new URL(`/repos/${OWNER}/${NAME}/actions/${path}`, API);
        for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
        const headers = { Accept: 'application/vnd.github+json' };
        let res = await fetchImpl(url.href, { headers: token ? { ...headers, Authorization: `Bearer ${token}` } : headers });
        if (!res.ok && token) res = await fetchImpl(url.href, { headers });
        if (!res.ok) throw new Error(`GitHub API ${path}: HTTP ${Number(res.status)}`);
        return res.json();
    };
    let run;
    if (runNumber) {
        run = await get(`runs/${runNumber}`);
    } else {
        const { workflow_runs: runs = [] } = await get('runs', { head_sha: commit, event: 'push', status: 'completed', per_page: '50' });
        run = runs.filter(r => r.path?.startsWith(WORKFLOW)).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        if (!run) return { passed: false, reason: `no finished Node.js CI run of ${commit}` };
    }
    const id = Number(run.id);
    const conclusion = conclusionOf(run.conclusion);
    const runFailed = { passed: false, reason: `the Node.js CI of ${commit} ended in '${conclusion}' (run ${id})` };
    if (conclusion !== 'success' && !OPTIONAL_FAILURES.has(conclusion)) return runFailed;
    const { jobs = [] } = await get(`runs/${id}/jobs`, { filter: 'latest', per_page: '100' });
    // A failed run passes only when its failed jobs are all optional, the others having passed; sonar, which never fails the run (continue-on-error), is checked next with its own reason
    const required = jobs.filter(job => !isOptional(job) && job.name !== 'sonar');
    const optionalFailed = jobs.some(job => isOptional(job) && job.conclusion !== 'success');
    const withoutMac = conclusion !== 'success';
    if (withoutMac && (!optionalFailed || required.some(job => job.conclusion !== 'success'))) return runFailed;
    const sonar = conclusionOf(jobs.find(job => job.name === 'sonar')?.conclusion);
    if (sonar !== 'success') return { passed: false, reason: `the sonar job of ${commit} ended in '${sonar}' (run ${id})` };
    const note = withoutMac ? ', the macOS job left out' : '';
    return { passed: true, reason: `the tests and SonarCloud passed on ${commit}${note} (run ${id})` };
}

// Returns the exit code for these arguments and this environment
export async function main(args, env = process.env, fetchImpl = fetch) {
    const netlify = args.includes('--netlify-ignore');
    const runIndex = args.indexOf('--run');
    const runId = runIndex === -1 ? '' : args[runIndex + 1];
    const sha = args.find((arg, index) => !arg.startsWith('--') && (runIndex === -1 || index !== runIndex + 1)) || env.COMMIT_REF;
    // Netlify: a deploy preview or a branch deploy builds as before
    if (netlify && env.CONTEXT !== 'production') {
        console.log('Netlify build outside production: not gated by the CI');
        return 1;
    }
    let result;
    try {
        result = await ciPassed({ sha, runId, token: env.GH_TOKEN || env.GITHUB_API_TOKEN, fetchImpl });
    } catch (error) {
        // The CI can't be read: nothing is deployed
        result = { passed: false, reason: `the CI of the commit could not be read (${error.message})` };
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
