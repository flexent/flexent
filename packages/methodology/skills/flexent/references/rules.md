## Choose a home for behavior

- Keep an internal calculation private on the class that uses it, including calculations that only read their arguments.
- Put record mutations on the owner that enforces their invariants. Give a format decoder ownership of raw input validation.
- Put generic calculations on interchangeable values in a subject-named util module. Move a package-local function to the specialized package’s helpers only when no class owns it.
- Treat repeated first parameters and repeated validation in helpers as evidence of a missing owner.
- Use injected services for replaceable behavior. Keep immutable class-owned constants at module scope.

## Decode application data

- Decode external data as `unknown`. Define concrete interfaces, field schemas and optionality at the boundary.
- Model a small set of dependent fields with a string literal union or enum and optional fields. Check their combination after decoding.
- For distinct payload formats, decode the kind and opaque payload, then decode the payload with the selected schema. Reject unknown kinds.
- Keep mapped and conditional types inside specialized library implementations. Spell out application request and response fields at their use site.
