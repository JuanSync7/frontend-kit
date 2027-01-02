# Working in this repo

Seven standalone npm packages, one folder each; [README.md](README.md) lists them. This file is for any coding agent
(Codex, Antigravity, Claude Code and others). `CLAUDE.md` only imports it, so edit this one.

## Before you start: open the playbook for the work

How this owner works is written down. Before the first edit or review, open the one page that matches the request and
follow it. Do this for small requests too, and say in your answer which page you used.

| The request is to | Open first |
|---|---|
| write or change code | `.agents/skills/coding/SKILL.md` |
| review a change | `.agents/skills/review/SKILL.md` |
| add or change a LEGO part, a token tool, a hidden part, a scene word or a hatch rule | the README of that package, then `.agents/skills/coding/SKILL.md` |

The playbooks also speak of a node, a packet and a ledger: that is Jarvis, which runs them as steps. With no ledger
here, the request is the packet, `npm run check` is the gate, and your final message is the hand-over. If a page cannot
be read, say so and carry on.

## Rules of this repo

- **Each package stands alone.** One uses another only through its published name, never a path into the next folder.
- **Some sources live elsewhere.** `iso-lettering` and `blueprint` are published copies of kernels owned by the owner's
  private vault: propose a change to those, do not only edit them here. The other packages are owned here, and the site
  `JuanSync7/JuanSync7.github.io` holds synced copies of `bricks`, `design-tokens` and `hidden-parts`.
- **The gate:** `npm ci`, `npm run build`, then `npm run check`, all green before you call a change done.
- **A release** is a version raised in the package's `package.json`; only the owner runs the release workflow.

## The pinned playbooks

`.agents/skills/` holds copies from [agent-kit](https://github.com/JuanSync7/agent-kit), pinned in
`.agent-kit-lock.json`. Never edit them: CI fails an edited copy. A wrong or missing rule is an issue on agent-kit that
names the item and its version. CI warns when a newer version is out; to take it, from a clone of agent-kit:

```sh
python3 tools/agent-kit-sync sync coding@<version> <this repo> --into .agents/skills/coding
```

Update `agent` with the others, because they open its pages.
