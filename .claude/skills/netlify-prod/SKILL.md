---
name: netlify-prod
description: Puts the latest commit of main online on Netlify in one go - starts the builds if they are stopped, unlocks auto publishing if it is locked, builds main if no ready production deploy has that commit yet, then makes sure that deploy is the published one. Run only when the user types /netlify-prod.
disable-model-invocation: true
metadata:
  category: CI/CD & Deployment
---

# Publish main to production

Typing `/netlify-prod` is the user's go-ahead for every step below: run them without asking again, but stop and report at the first failure. Every action goes through the `netlify-ops` script (see its SKILL.md), always with `--yes`:

```
npm run netlify:ops -- <command> --yes
```

## Steps

1. **State**: run `npm run netlify:ops -- status` and `git fetch origin main`, then note the commit to publish, `git rev-parse --short origin/main`. Show what will go online with `git log <published commit>..origin/main --oneline` (empty when it is already live).
2. **CI**: only a commit whose Node.js CI passed on GitHub Actions goes online: the `ignore` command of `netlify.toml` cancels the production build of any other commit, and `netlify-build.yml` starts the build of a commit once its CI passed. Check it with `gh run list --workflow node.js.yml --commit <commit> --json status,conclusion`: stop and report if it failed, wait for it (same polling as below) if it is still running.
3. **Builds**: if `buildsStopped` is true, run `builds start --yes`. Netlify ignores the pushes while the builds are stopped.
4. **Lock**: if `published.locked` is true, run `unlock --yes`, so the deploy goes online and later pushes are published on their own again.
5. **Deploy of that commit**: look in `lastDeploys` for a `production` deploy whose `commit` is the commit to publish.
   - `ready`: use it.
   - Building (`new`, `enqueued`, `building`, `uploading`, `processing` and the like): wait for it.
   - Only a `canceled` one, the build of the push that the `ignore` command stopped while the CI ran: look at the last run of `netlify-build.yml` (`gh run list --workflow netlify-build.yml --limit 3`), which starts the build once the CI passed; wait for it.
   - None, or only `error` ones: run `build --yes`, then wait for the new deploy.
   - To wait, run `status` again every 30 seconds, for 15 minutes at most. Stop and report the `error` if the deploy fails, or the last state if it is still not ready after 15 minutes.
6. **Publish**: once auto publishing is unlocked, a deploy that becomes ready is published by itself. If the ready deploy of that commit is still not the `published` one (it was built while the site was locked), run `restore <deploy id> --yes`.
7. **Check**: run `status` once more and confirm that `published.commit` is the commit of `origin/main` and that `published.locked` is false. Tell the user in a few lines: builds started or not, unlocked or not, deploy built or reused, published commit and time.

## Never

- Publish anything but the latest commit of `origin/main`, or a deploy whose context is not `production`.
- Lock auto publishing again, change any other build setting, or run a manual `netlify deploy --prod`.
