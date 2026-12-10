# TODO

Open work on the methodology itself.

- [ ] Teach `check-structure.mjs` the misplaced-helper signs it can see: helper modules named `utils`, `helpers`, `common` or `*-utils`, and helper functions whose first parameter is a class from the same package.
- [ ] Lint Vue roles. Flag shared components that inject app services and views that receive managers as props. Screen-specific partials may inject managers.
- [ ] Validate the skill with `skills-ref validate` in CI, and add a few eval prompts ("add a manager", "persist this setting", "extract this calculation from the manager") that check where an agent puts things, including whether it reaches for a `static`.
- [ ] Write a recipe for a full-stack app: a Protocomm `proto` package, server domains, and a typed frontend client.
- [ ] Write a recipe for a CLI (`commands/` plus `services/`).
