# Flow viewer: live view of agent runs on your own PC

A small local web page that shows our team's agents working: which stage is active, gates waiting for Ariel, review loops
(cap 3), context per agent (warn 40%, handoff at 50%), cross-model checks, memory saves and credits per gate. It only reads
files on your machine.

Two tabs: **Sprint** (`flows/team-sprint.flow.json`, the whole sprint from intake to retro) and **Task** (`flows/team-task.flow.json`,
one task from plan to merge). The original be-agentic flows (`be-agentic-v2`, `micad-merged`) stay available in the Flow menu.

- **Needs:** Node 20 or newer. Nothing to install, no network, no CDN, no tokens.
- **Local only:** the server binds to 127.0.0.1, checks the Host and Origin headers and never writes anything. Do not expose the port.

## Run it

From the repo root:

```
node flow-viewer/live/server.mjs
```

Open http://localhost:4981/. **Live (local server)** is the default source when the server runs; pick a tab. **Session**
picks which Copilot session to follow. Each entry reads `repo · root agent · start time · id`; team runs (started with
`--agent team-orchestrator`) are grouped under **Team runs**, every other chat under **Other chats**.
**Newest** (default) follows the newest team run, so a new run is not mixed with an older one; **All orchestrator runs** merges
them; **Any chat** also folds in plain chats (VS Code chat, other agents), shown on the **Other chat** card, never on
the orchestrator card. **Repo** keeps only sessions started in one repo (it filters the Session list, the view and the
Runs panel). Use the
**Simulator** source with the "Generic walk" scenario to see a tab without a live session.

### Several IDE windows

One server is enough per machine. Every Copilot agent session (Copilot CLI, VS Code Copilot chat) writes
`~/.copilot/session-state/<id>/events.jsonl`, whatever window or repo it runs in, and the server follows that folder.
Start it with `--replay` to also load past sessions (without it: only sessions active in the last 6 hours, from now on).
Only one server can hold port 4981. A tool that does not write that folder is not seen; a different machine, WSL or a dev
container has its own home folder, so run a server there or point `--watch <dir>` at its `session-state` folder.

To see each role work in its own context, run the task from the Copilot CLI with the orchestrator as the main chat:
`copilot --agent team-orchestrator --disable-builtin-mcps -p "<task>"`. It only has `bash` and `task`, so it delegates every
stage and its own context stays small. Every subagent gets its own card with its own context bar and credits.

## Runs panel

The **Runs** panel lists past and current orchestrator runs (newest first), read from `GET /api/runs`. Each row shows the
first 8 characters of the session id, the start time and the credits. Click a row to follow that run: the viewer switches to
**Live (local server)** if needed and selects the session in the **Session** picker. The selected row is marked.

- **Keyboard:** each row is a real button. Press Tab to move between rows and Enter or Space to pick one.
- **Refresh:** the list loads once when the page opens. Press **Refresh** to see runs started since then.
- **Messages:** "No orchestrator runs found yet." when there are none; "Could not load runs. Check the local server and try
  Refresh." when the request fails. Messages are announced to screen readers.
- The panel is hidden when the page is opened from `file://` (no server).

## Show the exact stage (markers)

Subagent starts and ends light their node on their own. To mark the exact stage, the agent doing the work runs (chain with `&&`):

```
node flow-viewer/live/scripts/stage.mjs <node> start|end|fail [TASK-ID]
node flow-viewer/live/scripts/stage.mjs gate <gate> open|pass|reject
node flow-viewer/live/scripts/stage.mjs loop <TASK-ID> <round>
```

The script only prints the line; the viewer sees the command in Copilot's log. Only shell commands count, so editing a file that shows marker examples moves nothing. Write the `stage.mjs` path literally: a shell variable (`node $S ...`) hides it from the log. Node ids start with `t-` (Task tab) or `s-`
(Sprint tab), so a marker moves only its own tab. When the main chat runs a marker for a node another role owns, the node's
owner gets the credit. The node and gate ids are listed in `agents/team-workflow.agent.md` ("Live Progress").

| Option | Meaning |
|---|---|
| `--flow <id>` | stream used by `/api/events` without `?flow=` (default: `team-task`; events are mapped for every flow) |
| `--repo <dir>` | be-agentic root with `docs/agent-workflow/` (default: the current folder, or `MICAD_WORKFLOW_ROOT`) |
| `--feature <text>` | follow the feature folder whose path contains this text (default: the newest one; the view starts over when another becomes newest) |
| `--port <n>` | default 4981 |
| `--no-workflow` | do not follow the workflow files |
| `--no-watch` | do not follow Copilot's own session log |
| `--replay` | replay existing Copilot sessions from the start |

## What it reads

1. Only for the be-agentic flows: `docs/agent-workflow/<year>/<feature>/events.jsonl` and `runs/R<n>/events.jsonl`, written by `scripts/workflow-state.mjs`
   (stages, gates, questions, tasks, results, consults, resets, memory saves).
2. Also be-agentic only: `docs/agent-workflow/.local/validator.jsonl` and the run events: validator warnings.
3. `~/.copilot/session-state/<id>/events.jsonl` (Copilot CLI's own log): subagents, tool calls, context size, credits, permission prompts.
   Credits per gate come from here, so a feature without a Copilot log shows 0 credits.

Replay a finished run: choose **Replay a file...** and select the feature `events.jsonl`, the run `events.jsonl` and, if you
have it, the Copilot log together. They are merged by time.

## Run list API (`/api/runs`)

`GET /api/runs` returns one summary per orchestrator session, newest first (`?all=1`: every session, which the viewer uses for picker labels and the Repo filter):

```json
[
  { "session": "<session id>", "startedAt": "<ISO time>", "endedAt": "<ISO time or null>", "credits": 1.25, "rootAgent": "team-orchestrator", "repo": "AI-AGENTS-STRUCTURE" }
]
```

| Field | Meaning |
|---|---|
| `session` | the session folder name under `~/.copilot/session-state/` |
| `startedAt` | first event time in that session's `events.jsonl` (`null` if none) |
| `endedAt` | time of the last terminal event (`session.end`/`shutdown`/`stopped`/`task_complete`); `null` while the run is still active, including after a later `session.start`/`resume` |
| `credits` | the session total from the usage checkpoint, or the sum of usage records when there is no checkpoint |
| `rootAgent` | `team-orchestrator`; other sessions are left out unless `?all=1` (then the root agent or `null`) |
| `repo` | GitHub repo name from the session's start context, else its folder name; `chat` for a VS Code chat outside a repo; `null` if unknown |

- **Read-only:** it only reads `events.jsonl` files in the watched session-state folder and writes nothing.
- **No paths from the request:** the only query option is `all=1`; nothing in the request picks a folder or file.
- **Same checks as `/api/health`:** a request whose Host is not `127.0.0.1:<port>` or `localhost:<port>` gets 403.
- Returns `[]` with `--no-watch` or when the folder is missing, and 500 `{"error":"runs unavailable"}` if listing fails.

```
curl http://localhost:4981/api/runs
```

## Privacy

The page shows event types, role names, tool names, paths and a short summary per tool call (the first 70 characters of a
command or path) and the first 120 characters of a question to you. It never shows message text. Command beginnings can still
contain something you would rather not screenshot, so treat the page like your terminal.

## Another flow

A workflow is one JSON file in `flows/`. Edit it (then run `node scripts/build.mjs` so the page also works from `file://`), or
load another file with **Load flow...**. The viewer maps events by node id, so a changed flow needs no code change.
Flow fields we added: `node.agents` (more roles that own a node), `meta.rootAgent` (who the main chat is), `meta.loopCap`.

## Tests

`node --test test/core.test.js` (the helper's real output, the sample run, the server and the adapters).
CI runs the same suite on pull requests that touch `flow-viewer/live/**` or `scripts/ctx-check*`
(`.github/workflows/flow-viewer-tests.yml`).

## Not verified yet

The Windows run, and a full real sprint driven by markers. VS Code with the Copilot SDK writes the same session log
(`~/.copilot/session-state/<id>/events.jsonl`), so the live view works there too. The sample
run in `test/fixtures/` was generated by the helper, not recorded from a live run.
