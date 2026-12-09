// The deploy modes of .github/workflows/azure-static-web-apps.yml, modelled on the Netlify settings: the AZURE_DEPLOY repository variable (production or unset, staging, off) for a push, once its Node.js CI is done (workflow_run), the target input for a manual run; its GitHub expressions evaluated here on each case, without GitHub
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const workflow = yaml.load(fs.readFileSync(path.join(__dirname, '..', '..', '.github', 'workflows', 'azure-static-web-apps.yml'), 'utf8'));
const job = workflow.jobs.deploy;
const deploy = job.steps.find(step => String(step.uses).startsWith('Azure/static-web-apps-deploy@'));
// A GitHub expression as the workflow writes it, ${{ name }}
const expr = name => ['$', '{{ ', name, ' }}'].join('');

// Evaluates a GitHub expression of this workflow (strings, dotted names, ==, !=, &&, || and parentheses) on a context, the way GitHub does: && and || give back one of their operands
function evaluate(expression, context) {
    const tokens = expression.replace(/^\$\{\{\s*|\s*\}\}$/g, '').match(/'[^']*'|[A-Za-z_][\w.]*|==|!=|&&|\|\||[()]/g);
    let at = 0;
    const primary = () => {
        const token = tokens[at++];
        if (token === '(') {
            const value = or();
            at++;
            return value;
        }
        return token.startsWith("'") ? token.slice(1, -1) : context[token];
    };
    const compare = () => {
        const left = primary();
        if (tokens[at] !== '==' && tokens[at] !== '!=') return left;
        const equal = tokens[at++] === '==';
        return (left === primary()) === equal;
    };
    const and = () => {
        let value = compare();
        while (tokens[at] === '&&') {
            at++;
            const right = compare();
            value = value ? right : value;
        }
        return value;
    };
    const or = () => {
        let value = and();
        while (tokens[at] === '||') {
            at++;
            const right = and();
            value = value || right;
        }
        return value;
    };
    return or();
}

// What a run does: skipped, or the TARGET and the deployment_environment of the deploy step; a push or a pull request reaches the workflow at the end of its Node.js CI run
function outcome(event, variable, input, head = 'abc123') {
    const manual = event === 'workflow_dispatch';
    const context = { 'github.event_name': manual ? event : 'workflow_run', 'github.event.workflow_run.event': manual ? undefined : event, 'github.event.workflow_run.head_sha': manual ? undefined : 'abc123', 'github.sha': head, 'vars.AZURE_DEPLOY': variable ?? '', 'inputs.target': input };
    if (!evaluate(job.if, context)) return 'skipped';
    const target = evaluate(job.env.TARGET, context);
    return { target, environment: evaluate(deploy.with.deployment_environment, { ...context, 'env.TARGET': target }) };
}

test.describe('azure deploy modes', () => {
    test('a push publishes to production when AZURE_DEPLOY is unset or production, as Netlify auto publishing', () => {
        expect(outcome('push', undefined)).toEqual({ target: 'production', environment: '' });
        expect(outcome('push', 'production')).toEqual({ target: 'production', environment: '' });
    });

    test('a push goes to the staging preview environment when AZURE_DEPLOY is staging, production left as it is, as a locked Netlify deploy', () => {
        expect(outcome('push', 'staging')).toEqual({ target: 'staging', environment: 'staging' });
    });

    test('a push builds nothing when AZURE_DEPLOY is off, as stopped Netlify builds', () => {
        expect(outcome('push', 'off')).toBe('skipped');
    });

    test('a manual run deploys to its target whatever AZURE_DEPLOY says, to publish or restore by hand', () => {
        for (const variable of [undefined, 'production', 'staging', 'off']) {
            expect(outcome('workflow_dispatch', variable, 'production')).toEqual({ target: 'production', environment: '' });
            expect(outcome('workflow_dispatch', variable, 'staging')).toEqual({ target: 'staging', environment: 'staging' });
        }
    });

    test('the Node.js CI of a pull request deploys nothing', () => {
        for (const variable of [undefined, 'production', 'staging']) expect(outcome('pull_request', variable)).toBe('skipped');
    });

    test('the CI of a commit main has moved past deploys nothing: the CI of the newer commit deploys it', () => {
        expect(outcome('push', 'production', undefined, 'def456')).toBe('skipped');
    });

    test('checks that the tests and SonarCloud passed on the commit before building it', () => {
        const names = job.steps.map(step => step.name ?? step.uses ?? step.run);
        const check = job.steps.find(step => step.name === 'Check that the tests and SonarCloud passed on the commit');
        expect(check.run).toBe('node .github/scripts/ci-passed.mjs "$SHA" --run "$RUN_ID"');
        expect(names.indexOf(check.name)).toBeLessThan(names.indexOf('npm run build'));
        // The default ref, never a ref named by the triggering run (SonarCloud S7631)
        expect(job.steps[0].with?.ref).toBeUndefined();
        expect(job.env.SHA).toBe(expr('github.sha'));
    });

    test('runs at the end of the Node.js CI of main and by hand, with the two targets, production by default', () => {
        expect(workflow.on.workflow_run).toEqual({ workflows: ['Node.js CI'], types: ['completed'], branches: ['main'] });
        expect(workflow.on.push).toBeUndefined();
        const { target } = workflow.on.workflow_dispatch.inputs;
        expect(target.options).toEqual(['production', 'staging']);
        expect(target.default).toBe('production');
        expect(job.permissions).toEqual({ contents: 'read', actions: 'read' });
    });

    test('the azure-prod skill finds the production deploys by the name of the deploy step and starts one with the target input', () => {
        const skill = fs.readFileSync(path.join(__dirname, '..', '..', '.claude', 'skills', 'azure-prod', 'SKILL.md'), 'utf8');
        expect(deploy.name.replace(/\$\{\{ env\.TARGET \}\}/, 'production')).toBe('Deploy to Azure Static Web Apps (production)');
        expect(skill).toContain('`Deploy to Azure Static Web Apps (production)`');
        expect(skill).toContain('gh workflow run azure-static-web-apps.yml -f target=production');
        expect(skill).toContain('gh variable set AZURE_DEPLOY --body production');
        expect(job.env.TARGET).toContain('vars.AZURE_DEPLOY');
    });

    test('the deploy-mode skill follows netlify-prod and azure-prod for prod, sets AZURE_DEPLOY to staging or off and calls existing netlify-ops commands', () => {
        const skills = path.join(__dirname, '..', '..', '.claude', 'skills');
        const skill = fs.readFileSync(path.join(skills, 'deploy-mode', 'SKILL.md'), 'utf8');
        const ops = fs.readFileSync(path.join(skills, 'netlify-ops', 'netlify-ops.mjs'), 'utf8');
        for (const prod of ['netlify-prod', 'azure-prod']) {
            expect(skill).toContain(`.claude/skills/${prod}/SKILL.md`);
            expect(fs.existsSync(path.join(skills, prod, 'SKILL.md'))).toBe(true);
        }
        expect(skill).toContain('gh variable set AZURE_DEPLOY --body <staging|off>');
        expect(outcome('push', 'staging')).toEqual({ target: 'staging', environment: 'staging' });
        expect(outcome('push', 'off')).toBe('skipped');
        for (const command of ['builds start', 'builds stop', 'lock']) {
            expect(skill).toContain(`\`${command} --yes\``);
            expect(ops).toContain(command.split(' ').pop());
        }
    });
});
