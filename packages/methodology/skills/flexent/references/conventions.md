## Files and directories

- Name modules containing a class or schema for their PascalCase subject. Keep a class-owned constant or interface beside the class unless a stricter directory contract applies.
- Use kebab-case for a function module. Name the subject precisely, such as `currency.ts`. Reject catch-all modules named `utils.ts`, `common.ts` or `helpers.ts`.
- Group modules by role and split large families by subject within that role. Keep public re-exports sorted in `index.ts`.
- Match suffix to ownership. Use `Manager` for app-scoped frontend state, `Controller` for per-instance frontend state, `Storage` for persistence and `Remote` for a remote system.
- Use `Scope` for a child mesh, `DomainImpl` for a peer-scoped protocol implementation and `Error` for an application error.
- Keep method names short. Give the operation a name that stands on its own. Use `findBySlug` or `setTitle`. Reject `slugFor` and `withTitle`.
- Use plain PascalCase CSS role names and component-prefixed modifiers, such as `.Heading` and `.NoteCard-pinned`.
