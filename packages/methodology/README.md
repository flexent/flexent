# @flexent/methodology

Shared conventions for organizing TypeScript, Vue and mesh-ioc applications.
The package distributes the always-on rules, the Flexent skill and a structure checker.

## Install

```sh
npm i --save-dev @flexent/methodology
```

On install, the package writes into the project that ran `npm install`:

| Path | What | Read by |
|------|------|---------|
| `.agents/flexent/RULES.md` | installed copy of the always-on rules, refreshed by `sync` | (through the entries below) |
| `AGENTS.md` | one line, `[Flexent] Follow .agents/flexent/RULES.md`, appended near the end (or updated where you moved it); the rest of the file is yours | Codex, GitHub Copilot, Gemini CLI, and most other agents |
| `.claude/rules/flexent.md` | a link to `RULES.md`, loaded on every session | Claude Code |
| `.cursor/rules/flexent.mdc` | `RULES.md` as an always-on rule | Cursor |
| `.agents/skills/flexent/` | the `flexent` Agent Skill: the full rule set, reasoning, conventions, structure checker | Codex, Cursor, GitHub Copilot, and other Agent Skills tools |
| `.claude/skills/flexent` | a link to the skill above | Claude Code |
| `CLAUDE.md` | `@AGENTS.md`, created only when missing | Claude Code, which doesn't read `AGENTS.md` on its own |

Commit these files. Agents that read the repository without installing anything (cloud agents, fresh clones) then see the same rules as everyone else.

On upgrade, `sync` replaces the legacy Flexent block in `AGENTS.md` with the pointer shown above. Keep local rules in the project’s own section of `AGENTS.md`. The installed
Flexent skill directory is managed as a unit and is replaced when it differs
from the package. Put custom skills in a sibling directory.

The install step is skipped in CI, for global installs, and when `FLEXENT_METHODOLOGY_SKIP=1` is set. If your package manager skips install scripts, run `npx flexent-methodology sync` once after installing or upgrading.

## Commands

```sh
npx flexent-methodology sync [root]       # install or refresh the rules and skill
npx flexent-methodology check [root]      # exit 1 if they are missing or stale (for CI)
npx flexent-methodology structure [dir]   # report module kinds and directory roles that drifted
```

If an existing `CLAUDE.md` does not import `@AGENTS.md`, `check` reports
it. Add the import there. The installer only creates `CLAUDE.md` when it is missing.

## Other tools

| Tool | Rules | Skill |
|------|-------|-------|
| **Claude Code** (as a plugin) | — | `/plugin marketplace add flexent/flexent`, then `/plugin install flexent@flexent` |
| **Cursor** (as a plugin) | the plugin adds `rules/flexent.mdc` as an always-on rule | Customize → Plugins → From GitHub Repository → `flexent/flexent` |
| **Gemini CLI** | add `"context": { "fileName": ["AGENTS.md", "GEMINI.md"] }` to `.gemini/settings.json` | `.agents/skills/flexent` |
| **Claude.ai, Claude Desktop** | paste the contents of `.agents/flexent/RULES.md` into the project instructions | zip `skills/flexent` and upload it under Settings → Capabilities → Skills |
| **ChatGPT** (chat) | paste the contents of `.agents/flexent/RULES.md` into the project or custom instructions | upload `skills/flexent` where your plan supports skills, or attach the references you need |

A plugin installs the skill for one person. The npm package is what makes the rules part of the project.

## Guidelines

Start with the [always-on rules](./AGENTS.md). The [Flexent skill](./skills/flexent/SKILL.md)
links to the detailed references and includes workflows for writing, auditing and refactoring code.
Record project-specific rules as described in [Projects extend Flexent](./skills/flexent/references/principles.md#projects-extend-flexent).

Use `@flexent/eslint-config` and, for Vue projects, `@flexent/eslint-config-vue`
to check the conventions covered by the [lint rules](./skills/flexent/references/style.md).
