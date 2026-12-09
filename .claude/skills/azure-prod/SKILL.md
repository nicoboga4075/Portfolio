---
name: azure-prod
description: Puts the latest commit of main online on the Azure Static Web Apps copy in one go - checks its Node.js CI, sets the AZURE_DEPLOY variable back to production if it says staging or off, deploys main to production by hand if no successful production deploy has that commit yet, waits for it, then checks the live address. Run only when the user types /azure-prod.
disable-model-invocation: true
metadata:
  category: CI/CD & Deployment
---

# Publish main to the Azure copy

The Azure counterpart of `netlify-prod`, for the `azure-static-web-apps.yml` workflow and the `AZURE_DEPLOY` repository variable (`netlify-ops` skill, "The Azure copy"). Typing `/azure-prod` is the user's go-ahead for every step below: run them without asking again, but stop and report at the first failure. It touches nothing on Netlify.

## Steps

1. **State**: `git fetch origin main`, then note the commit to publish, `git rev-parse origin/main`. Read `gh variable get AZURE_DEPLOY` (an error means unset, so `production`) and the last runs, `gh run list --workflow azure-static-web-apps.yml --limit 10 --json databaseId,headSha,event,status,conclusion,createdAt`.
2. **Published commit**: a run deployed to production when its deploy step is named `Deploy to Azure Static Web Apps (production)` (`gh run view <id> --json jobs`, the step names of the `deploy` job) and succeeded. The newest such run gives the published commit; show what will go online with `git log <published commit>..origin/main --oneline` (empty when it is already live).
3. **CI**: only a commit whose Node.js CI passed on GitHub Actions goes online. The Azure workflow runs after that CI and refuses a commit whose CI failed, a test or the `sonar` job; this step still tells the user why, or waits for a CI still running. Check it with `gh run list --workflow node.js.yml --commit <commit> --json status,conclusion`: stop and report if it failed, wait for it (same polling as below) if it is still running.
4. **Variable**: if `AZURE_DEPLOY` is `staging` or `off`, run `gh variable set AZURE_DEPLOY --body production`, so later pushes are published on their own again (the builds started and the deploy unlocked, on Netlify).
5. **Deploy of that commit**: look for a run of the commit to publish whose deploy step is the production one.
   - Succeeded: use it.
   - Queued or in progress: wait for it.
   - None, failed, or only staging or skipped runs: `gh workflow run azure-static-web-apps.yml -f target=production` (it deploys the head of `main`), then find the new run with `gh run list --workflow azure-static-web-apps.yml --event workflow_dispatch --limit 1` and wait for it.
   - To wait, read `gh run view <id> --json status,conclusion` every 30 seconds, for 15 minutes at most. Stop and report the failed step (`gh run view <id> --log-failed`, its last lines) if it fails, or the last state if it is still running after 15 minutes.
6. **Check**: on the production address (`config.azure.url` of `package.json`), `/` answers a `301` to the home page of the default language and that page a `200`. Tell the user in a few lines: variable changed or not, deploy reused or started, published commit and time, the address.

## Never

- Publish anything but the latest commit of `origin/main`, or deploy to the staging preview environment.
- Set `AZURE_DEPLOY` to anything but `production`, change the workflow, the secret or the app settings, or deploy with the Static Web Apps CLI (`swa deploy`).
- Touch Netlify: `netlify-prod` publishes there.
