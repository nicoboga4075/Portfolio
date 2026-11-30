// Keeps one Jira ticket per failing workflow of main: opens it when the workflow fails (or comments the ticket already open), and comments and closes it once the workflow passes again. Run by .github/workflows/jira.yml after each run of the watched workflow.
const env = process.env;
const LABEL = "ci-failure";
const project = env.JIRA_PROJECT || "PORTFOLIO";
const jiraApi = `${env.JIRA_BASE_URL.replace(/\/$/, "")}/rest/api/3`;
const credentials = Buffer.from(`${env.JIRA_USER}:${env.JIRA_API_TOKEN}`).toString("base64");
const jiraHeaders = {
  Authorization: `Basic ${credentials}`,
  Accept: "application/json",
  "Content-Type": "application/json"
};
const summary = `CI failed on main: ${env.WORKFLOW}`;
const shortSha = env.HEAD_SHA.slice(0, 7);

async function jira(method, path, body) {
  const res = await fetch(`${jiraApi}${path}`, { method, headers: jiraHeaders, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(`Jira ${method} ${path}: HTTP ${res.status} ${await res.text()}`);
  // A 204 (comment-free transition) has no body to read
  return res.status === 204 ? null : res.json();
}

// The failed jobs of the run, each with its first failed step; an empty list when the GitHub API can't be read, so the ticket is still written
async function failedJobs() {
  const res = await fetch(`${env.GITHUB_API_URL}/repos/${env.GITHUB_REPOSITORY}/actions/runs/${env.RUN_ID}/jobs?filter=latest&per_page=100`, {
    headers: { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: "application/vnd.github+json" }
  });
  if (!res.ok) return [];
  const { jobs = [] } = await res.json();
  return jobs.filter(job => job.conclusion === "failure").map(job => {
    const step = (job.steps || []).find(s => s.conclusion === "failure");
    return step ? `${job.name} (step: ${step.name})` : job.name;
  });
}

// Atlassian Document Format: one paragraph per line, a link where a line holds a URL
const text = value => ({ type: "text", text: value });
const link = (value, href) => ({ type: "text", text: value, marks: [{ type: "link", attrs: { href } }] });
const paragraph = (...content) => ({ type: "paragraph", content });
const doc = (...content) => ({ type: "doc", version: 1, content });
const list = items => ({ type: "bulletList", content: items.map(item => ({ type: "listItem", content: [paragraph(text(item))] })) });

function failureBody(jobs) {
  const firstLine = (env.COMMIT_MESSAGE || "").split("\n")[0];
  // The subject line of the commit after the short SHA, or nothing for a commit without one
  const subject = firstLine ? ": " + firstLine : "";
  const blocks = [
    paragraph(text(`${env.WORKFLOW} failed on main at ${shortSha}${subject} (pushed by ${env.ACTOR}).`)),
    paragraph(text("Run: "), link(env.RUN_URL, env.RUN_URL))
  ];
  // No failed job found (GitHub API unreadable, or a run failed before any job): the run link is enough
  if (jobs.length) blocks.push(paragraph(text("Failed jobs:")), list(jobs));
  return doc(...blocks);
}

// A Jira key as Jira writes it (PORTFOLIO-12): anything else from the answer is refused before it goes into a URL or the log
function issueKey(key) {
  if (typeof key !== "string" || !/^[A-Z][A-Z0-9_]*-\d+$/.test(key)) throw new Error("Jira answered an invalid issue key");
  return key;
}

async function openTicket() {
  const jql = `project = "${project}" AND labels = "${LABEL}" AND statusCategory != Done ORDER BY created DESC`;
  const { issues = [] } = await jira("POST", "/search/jql", { jql, fields: ["summary"], maxResults: 50 });
  const found = issues.find(issue => issue.fields.summary === summary);
  return found ? { key: issueKey(found.key) } : null;
}

// The task type of the project, whatever its language ("Task", "Tâche"), else its first standard type that isn't an epic
async function taskType() {
  const { issueTypes = [] } = await jira("GET", `/issue/createmeta/${encodeURIComponent(project)}/issuetypes`);
  const standard = issueTypes.filter(type => !type.subtask && type.hierarchyLevel !== 1 && type.name !== "Epic");
  const task = standard.find(type => /^(task|tâche)$/i.test(type.name)) || standard[0];
  if (!task) throw new Error(`Jira project ${project} has no standard issue type`);
  return task.id;
}

async function onFailure(ticket) {
  const body = failureBody(await failedJobs());
  // A ticket is already open for this workflow: one more failure is a comment on it, not a new ticket
  if (ticket) {
    await jira("POST", `/issue/${ticket.key}/comment`, { body });
    return "commented the open ticket";
  }
  const created = await jira("POST", "/issue", {
    fields: { project: { key: project }, issuetype: { id: await taskType() }, summary, labels: [LABEL], description: body }
  });
  issueKey(created.key);
  return "created a ticket";
}

async function onSuccess(ticket) {
  // Nothing open for this workflow: a green run has nothing to close
  if (!ticket) return "nothing to close";
  await jira("POST", `/issue/${ticket.key}/comment`, {
    body: doc(paragraph(text(`${env.WORKFLOW} passes again on main at ${shortSha}: `), link(env.RUN_URL, env.RUN_URL)))
  });
  const { transitions = [] } = await jira("GET", `/issue/${ticket.key}/transitions`);
  const done = transitions.find(t => t.to?.statusCategory?.key === "done");
  // A workflow without a transition to a done status: the comment says it passes, the ticket stays for a human to close
  if (!done) return "commented the open ticket, no transition to done";
  await jira("POST", `/issue/${ticket.key}/transitions`, { transition: { id: done.id } });
  return "closed the open ticket";
}

const ticket = await openTicket();
// Only failure and success reach this script (the if of the workflow): any other conclusion leaves Jira alone
const outcome = env.CONCLUSION === "failure" ? await onFailure(ticket) : await onSuccess(ticket);
// A fixed sentence, never a value read from Jira, so an answer of Jira can never write into the log (the ticket is found with the label ci-failure)
console.log(`Jira: ${outcome}`);
