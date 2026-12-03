#!/usr/bin/env bash
set -euo pipefail

BASE_DIR="/home/arieljay/.config/Code/User"
REPORT_DIR="$BASE_DIR/weekly-reports"
REPORT_DATE="$(date +%F)"
REPORT_FILE="$REPORT_DIR/weekly-${REPORT_DATE}.md"

mkdir -p "$REPORT_DIR"

python3 - <<'PY' "$REPORT_FILE"
import json
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime

report_file = sys.argv[1]

feeds = [
    ("OpenAI News", "https://openai.com/news/rss.xml"),
    ("Anthropic News", "https://www.anthropic.com/news/rss.xml"),
    ("Google AI Blog", "https://ai.googleblog.com/feeds/posts/default?alt=rss"),
    ("Hugging Face Blog", "https://huggingface.co/blog/feed.xml"),
    ("VS Code Updates", "https://code.visualstudio.com/feed.xml"),
]

def fetch_titles(url, limit=3):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "weekly-ai-upgrade-bot/1.0"})
        with urllib.request.urlopen(req, timeout=12) as resp:
            data = resp.read()
        root = ET.fromstring(data)

        candidates = []
        # RSS format
        for item in root.findall(".//item"):
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            if title:
                candidates.append((title, link))

        # Atom format fallback
        if not candidates:
            ns = {"atom": "http://www.w3.org/2005/Atom"}
            for entry in root.findall(".//atom:entry", ns):
                title = (entry.findtext("atom:title", default="", namespaces=ns) or "").strip()
                link = ""
                link_el = entry.find("atom:link", ns)
                if link_el is not None:
                    link = (link_el.attrib.get("href") or "").strip()
                if title:
                    candidates.append((title, link))

        return candidates[:limit]
    except Exception:
        return []

def read_json(path):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None

settings = read_json("/home/arieljay/.config/Code/User/settings.json") or {}
mcp = read_json("/home/arieljay/.config/Code/User/mcp.json") or {}
servers = sorted((mcp.get("servers") or {}).keys())

auto_approve = settings.get("chat.tools.terminal.autoApprove", {})
deny_rules = [k for k, v in auto_approve.items() if v is False or (isinstance(v, dict) and v.get("approve") is False)]

lines = []
lines.append(f"# Weekly AI Upgrade Review — {datetime.utcnow().strftime('%Y-%m-%d')} (UTC)")
lines.append("")
lines.append("Global scope only:")
lines.append("- /home/arieljay/.config/Code/User/agents/")
lines.append("- /home/arieljay/.config/Code/User/prompts/")
lines.append("- /home/arieljay/.config/Code/User/settings.json")
lines.append("- /home/arieljay/.config/Code/User/mcp.json")
lines.append("- /memories/")
lines.append("")
lines.append("## 1. Weekly News Summary")
for name, url in feeds:
    titles = fetch_titles(url, limit=3)
    lines.append(f"### {name}")
    lines.append(f"Source: {url}")
    if titles:
        for title, link in titles:
            if link:
                lines.append(f"- [{title}]({link})")
            else:
                lines.append(f"- {title}")
    else:
        lines.append("- Could not fetch this source this run.")
    lines.append("")

lines.append("## 2. Current Global Tooling Snapshot")
lines.append(f"- MCP servers configured: {', '.join(servers) if servers else 'none'}")
lines.append(f"- Terminal auto-approve deny rules: {len(deny_rules)}")
if deny_rules:
    for rule in deny_rules[:20]:
        lines.append(f"  - `{rule}`")
lines.append("")

lines.append("## 3. Upgrade Suggestions (Approval Required)")
lines.append("- [ ] Suggestion 1: [title]")
lines.append("  - Impact: High/Medium/Low")
lines.append("  - Effort: S/M/L")
lines.append("  - Risk: High/Medium/Low")
lines.append("  - Files to change: [global files only]")
lines.append("  - Rollback plan: [steps]")
lines.append("- [ ] Suggestion 2: [title]")
lines.append("")

lines.append("## 4. Workflow and Agent Improvements")
lines.append("- Branch policy checks")
lines.append("- Model routing checks")
lines.append("- Review gate quality")
lines.append("- Memory updates")
lines.append("")

lines.append("## 5. Ariel Approval Checklist")
lines.append("- [ ] Approve item 1")
lines.append("- [ ] Approve item 2")
lines.append("- [ ] Reject items: [list]")
lines.append("- [ ] Notes and constraints")
lines.append("")

lines.append("## 6. Manual Change Gate (Required)")
lines.append("No files are edited automatically by this report.")
lines.append("Apply only approved items in a follow-up reviewed change.")
lines.append("")

lines.append("## 7. Next Week Focus")
lines.append("- Top 3 items to monitor")

with open(report_file, "w", encoding="utf-8") as f:
    f.write("\n".join(lines) + "\n")
PY

echo "Weekly report generated: $REPORT_FILE"
