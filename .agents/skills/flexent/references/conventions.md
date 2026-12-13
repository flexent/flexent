## Files and directories

- Choose the [directory structure](directory-structure.md) for the workspace before naming the module.
- Name modules containing a class or schema for their PascalCase subject. Keep a class-owned constant or interface beside the class unless a stricter directory contract applies.
- Use kebab-case for a function module. Name the subject precisely, such as `currency.ts`. Reject catch-all modules named `utils.ts`, `common.ts` or `helpers.ts`.
- Group modules by role and split large families by subject within that role. Keep public re-exports sorted in `index.ts`.
- Match suffix to ownership. Use `Manager` for app-scoped frontend state, `Controller` for per-instance frontend state, `Storage` for persistence and `Remote` for a remote system.
- Use `Scope` for a child mesh, `DomainImpl` for a peer-scoped protocol implementation and `Error` for an application error.
- Keep method names short. Give the operation a name that stands on its own. Use `findBySlug` or `setTitle`. Reject `slugFor` and `withTitle`.
- Use plain PascalCase CSS role names and component-prefixed modifiers, such as `.Heading` and `.NoteCard-pinned`.

## Local events

- Use `Event<T>` from `nanoevent` for an application-owned stream of notifications. Retain the source library’s API for native DOM events and driver callbacks.
- Subscribe with `source.on(listener, this)` and call `source.removeAll(this)` when the owner stops. Call the returned subscription to remove a single listener.
- When exposing a subscription method, accept a final `group?: any`, pass it through to nanoevent and return the subscription. Expose `removeAll(group: any)` for grouped cleanup.
- For [replicated backend events](../../flexent-backend/references/events.md), use `AppEvents.subscribe` or `subscribeAll` with the same group convention.
