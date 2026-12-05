---
name: deploy-mode
description: Puts Netlify, the Azure Static Web Apps copy or both in the same deploy mode in one go - prod (the latest commit of main published now, and later pushes published on their own, through the steps of netlify-prod and azure-prod), staging (pushes built but production left as it is) or off (pushes build nothing) - showing both states first, changing only what differs, then checking. Run only when the user types /deploy-mode.
disable-model-invocation: true
metadata:
  category: CI/CD & Deployment
---

# Set the deploy mode

`/deploy-mode <prod|staging|off> [netlify|azure|both]`, `both` when no host is given. Typing it is the user's go-ahead for every change below, the builds and the publishing of `prod` included: run them without asking again, but stop and report at the first failure. Netlify goes through the `netlify-ops` script (always with `--yes`), Azure through the `AZURE_DEPLOY` repository variable and the `azure-static-web-apps.yml` workflow (`netlify-ops` skill, "The Azure copy").

## The modes

| Mode | Netlify | Azure (`AZURE_DEPLOY`) | A push to `main` |
|---|---|---|---|
| `prod` | builds running, published deploy unlocked, the latest commit of `main` published | `production`, the latest commit of `main` published | Built and published on its own |
| `staging` | builds running, published deploy locked | `staging` | Built (a Netlify deploy, the Azure `staging` preview environment), production left as it is |
| `off` | builds stopped, lock left as it is | `off` | Builds nothing |

## prod

Read `.claude/skills/netlify-prod/SKILL.md` (Netlify) and `.claude/skills/azure-prod/SKILL.md` (Azure) and follow their steps and their "Never" rules, for the hosts asked only, Netlify first then Azure: they set the mode (builds started and unlocked, `AZURE_DEPLOY` back to `production`), check the Node.js CI of the commit, build or reuse its deploy, publish it and check it. The `/deploy-mode prod` typed by the user is the go-ahead those skills ask for; their steps stay written there only, never copied here. A failure on Netlify stops before Azure. Then tell the user in a few lines, for each host: what changed, deploy built or reused, published commit and time.

## staging and off

1. **State**: `npm run netlify:ops -- status` (`buildsStopped`, `published.locked`, published commit) and `gh variable get AZURE_DEPLOY` (an error means unset, so `production`), for the hosts asked. Show them in a few lines, with the mode each one is in now.
2. **Change only what differs**, for each host asked:
   - Netlify `staging`: `builds start --yes` if `buildsStopped`, `lock --yes` if not `published.locked`.
   - Netlify `off`: `builds stop --yes` if the builds run.
   - Azure: `gh variable set AZURE_DEPLOY --body <staging|off>` if it says otherwise.
3. **Check**: read the states again and confirm each host asked is in the mode. Tell the user what changed, what was already set, and the published commit of each host. With `staging` on Azure, the preview is at `config.azure.url` with `-staging` after its first label (`https://<name>-staging.<region>.azurestaticapps.net`) after the next push or a `gh workflow run azure-static-web-apps.yml -f target=staging`, which this mode doesn't start.

## Never

- Build, deploy, restore or publish in `staging` or `off`: they only set the mode.
- Touch a host the user didn't ask for, or change any other build setting.
