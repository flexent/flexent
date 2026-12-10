# Principles

## Objects own behavior

In Flexent, a method signature tells the reader what varies from call to call.

| Input | Example | Where it lives |
|-------|---------|----------------|
| State that survives a call | The open document | An instance field |
| A choice the caller makes | The ID passed to `deleteNote(id)` | A parameter |
| A collaborator configured for the service | Storage or a logger | A container binding |

A class keeps its state and behavior together. A test mesh can supply different
collaborators without changing the callers. Operations on values and generic
utilities also have a place. See [Where code goes](./rules.md#where-code-goes).

## One source of truth per fact

Identify which object can change a fact and where its default is defined.
Derive other representations from that owner. For example, compute a display
label from the stored setting so the two cannot drift apart.

## Contracts carry invariants

A decoder gives callers a value they can use or an error they can handle.
Checks about mutable conditions, such as whether a user still has access,
belong where the decision is made.

## Consistency

Read nearby modules before choosing a pattern. Prefer the established approach
when it satisfies the contract. Keep entities, layers and options to those
needed by current callers.

## Projects extend Flexent

Record project-wide exceptions and domain rules in the project's `AGENTS.md`.
Put longer recipes and reference material in a project skill under
`.agents/skills/<project>/`. Project instructions take precedence.

Before adding a shared rule, name a decision it changes in another codebase
and the condition that makes it apply. Keep product behavior and architecture decisions whose answers depend on
the application in the project that owns them.
