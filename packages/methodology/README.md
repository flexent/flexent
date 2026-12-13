## Flexent methodology

- Install the general rules and the `flexent`, `flexent-backend` and `flexent-frontend` skills as a project development dependency.
- Commit the installed instructions and skills so fresh clones and hosted agents get the same conventions.
- Edit the [general rules](AGENTS.md) and [skill sources](skills/flexent/SKILL.md) in this package. Put application-specific instructions outside Flexent’s managed blocks.

```sh
npm install --save-dev @flexent/methodology
npm update @flexent/methodology
```

## Directory structure

- Use `src/main/` for implementation, `src/bin/` for executable entry points and `src/test/` for tests in every workspace. Omit unused directories.
- [Workspace and package trees](skills/flexent/references/directory-structure.md) cover simple and grouped apps, libraries, CLI, protocols and errors.
- The [server skill](skills/flexent-backend/SKILL.md) includes file examples for [app composition](skills/flexent-backend/references/app.md), [database services](skills/flexent-backend/references/db.md), transports, domains, storage, [event dispatch and selective WebSocket delivery](skills/flexent-backend/references/events.md) and remotes.
- The [Vue skill](skills/flexent-frontend/SKILL.md) includes file examples for a [SPA](skills/flexent-frontend/references/spa.md), [ViteSSG](skills/flexent-frontend/references/ssg.md), [controllers and sessions](skills/flexent-frontend/references/state.md), components and stylesheets.

## Agent instructions

- `AGENTS.md` and `.github/copilot-instructions.md` contain the full general rules between Flexent’s named markers. Sync replaces an older Flexent block or pointer in place.
- `.agents/flexent/RULES.md` contains a standalone copy. Claude loads `.claude/rules/flexent.md`. A missing `CLAUDE.md` is initialized with an import of `AGENTS.md`.
- `.cursor/rules/flexent.mdc` contains the rules with `alwaysApply: true`. Gemini imports the project instructions through `GEMINI.md`.
- `.agents/skills/` holds three package-owned skill directories. Claude links to each skill or receives a copy on filesystems without symlinks.
- Install extensions such as Nightshade alongside Flexent. Give each methodology its own block markers, filenames and skill directories. Keep project overrides in the project-owned text.
- The install hook refreshes generated files on a local npm install or update. With lifecycle scripts disabled, in CI, or after setting `FLEXENT_METHODOLOGY_SKIP=1`, run sync explicitly to refresh checked-in instructions.
- The Claude and Cursor plugin manifests also expose the skills. Use the npm installation for repository-wide, versioned instructions.

## Commands

```sh
npx flexent-methodology sync
npx flexent-methodology check
npx flexent-methodology structure .
```

- `sync [root]` installs or updates the rules and skills in the specified project.
- `check [root]` reports missing or stale files and exits with status 1 when changes are needed.
- `structure [dir]` checks package source roots, directory roles and the protocol file inventory. Run ESLint for syntax-aware checks.
- Regenerate the shipped Cursor plugin rule after editing the general rules.

```sh
npm run compile:ts
npm run rules -w @flexent/methodology
```
