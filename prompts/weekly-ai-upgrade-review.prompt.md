# Weekly AI Upgrade Review (Global)

Use this prompt weekly to produce an approval-ready upgrade report for Ariel.

## Instructions

- Analyze only global environment assets:
  - `/home/arieljay/.config/Code/User/agents/`
  - `/home/arieljay/.config/Code/User/prompts/`
  - `/home/arieljay/.config/Code/User/settings.json`
  - `/home/arieljay/.config/Code/User/mcp.json`
  - `/memories/`
- Gather latest updates from the week about:
  - AI model releases and behavior changes
  - Agent workflows and prompting best practices
  - MCP tools/servers and integrations
  - Security and reliability advisories relevant to agentic coding
- Produce actionable recommendations only.
- Do not apply changes automatically.

## Output Format

### 1. Weekly News Summary
- Key updates (model, tooling, standards)
- Why each update matters for this setup

### 2. New Tools and MCP Opportunities
- Tool/server name
- Use case
- Risk level
- Add now / monitor / skip

### 3. Upgrade Suggestions (Approval Required)
For each suggestion include:
- Change title
- Impact: High/Medium/Low
- Effort: S/M/L
- Risk: High/Medium/Low
- Exact files to update
- Proposed patch summary
- Rollback plan

### 4. Workflow and Agent Improvements
- Branch policy improvements
- Review gate improvements
- Instruction quality improvements
- Memory quality improvements

### 5. Approval Checklist for Ariel
- [ ] Approve item 1
- [ ] Approve item 2
- [ ] Approve item 3
- [ ] Reject items: [list]
- [ ] Notes and constraints

### 6. Next Week Focus
- Top 3 items to monitor next week
