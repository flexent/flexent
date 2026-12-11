## Isomorphic utilities

- Keep `packages/util/src/main/` importable in both Node and browser runtimes.
- Group pure operations by value or subject, such as `money.ts`, `string.ts` or `geometry/point.ts`.
- Give a function its inputs through arguments. Keep app configuration, managers, logging and mutable singletons with their owners.
- Move code that requires the DOM, Node filesystem or a remote client to a package for that environment.
- Put reusable value interfaces beside the operations that consume them. Export the public surface through a sorted `src/main/index.ts`.
- Test boundary values through the public functions in `src/test/`.
