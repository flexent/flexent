# Conventions

How things are named, which kind of module they are, and where they go.

## Names

- Use two or three words. Don't encode options in names (`createNoteWithDefaultsAndSave`).
- Methods are verb plus object: `openNote`, `listOrders`, `deleteNote`. Use a bare `get`, `list` or `open` only when the class name makes its object obvious.
- Use `remove` to take an element out of a collection (add/remove), and `delete` to destroy an entity.
- Don't leave a preposition as the last word of a method (`idsOf`, `pathFor`, `familyKeyOf`). Name the action (`listNoteIds`) or use a noun for a getter (`filePath`). A preposition in the middle is fine (`loadFromDisk`, `findBySlug`, `toTreeFamily`).
- Getters are nouns (`active`, `items`, `lastItem`). Boolean getters read as questions (`isSaved`, `hasUnreadItems`).
- Use the domain's terminology consistently. Use the same term for the same fact across code and schemas. Preserve established wire names and user-facing labels.

### Suffixes

| Suffix | Meaning |
|--------|---------|
| `XManager` | App-scoped frontend service |
| `XController` | Per-instance frontend state, created by a manager |
| `XService` | App-scoped backend service |
| `XStorage` | Persistence operations |
| `XScope` | A [scope](./ioc.md#scopes): the services of one lifecycle instance |
| `XView` | IoC-aware Vue view |
| `XSchema` | Schema constant. `XForm` is a form definition, and `XSpec` is its inferred value. |
| `XError` | Error class |

Members of one domain family share one suffix per directory (`exporters/CsvExporter.ts`, `exporters/PdfExporter.ts`).

### Files and identifiers

- CSS sub-element classes are plain `PascalCase` (`.Heading`, `.Body`), and modifiers are `Component-modifier` (`.NoteCard-pinned`). CSS variables local to a component carry its name: `--NoteCard-accent`.
- Namespace new browser-storage keys when apps share an origin, for example `notes.editor.layout`, `notes.sidebar.width`.

## Module kinds

Check the local microconvention before choosing a file. For example, add
`TimeoutError` as `TimeoutError.ts` alongside the other application errors. Import
its base class directly and re-export the class through the sorted barrel.

| Kind | File name | Exports | Example |
|------|-----------|---------|---------|
| Class module | `PascalCase.ts`, named after its class | one class, plus the types and constants it owns | `storage/OrderStorage.ts` |
| Definition module | `PascalCase.ts`, named after its subject | a named interface and its schema, or a form definition and its value type | `schema/Order.ts` |
| Helper module | `kebab-case.ts`, named after a value type or a generic concept | the type and the functions on it. One module per type or concept: add to it rather than starting a second. | `helpers/money.ts`, `util/slug.ts` |
| Type module | `types.ts`, or a lowercase module with no functions or classes | interfaces, type aliases, constants | `src/types.ts` |
| Entry point | `main.ts`, `entrypoint.ts`, `cli.ts` | bootstrapping | `src/main/cli.ts` |
| Barrel | `index.ts` | `export *` lines, sorted, nothing else | `src/main/index.ts` |
| Vue component | `PascalCase.vue` | one component | `components/notes/NoteView.vue` |

- Constants and types that belong to a class sit next to it in its module: `NOTE_TITLE_MAX_LENGTH`, `interface NoteFilter`.
- A domain class may share its module with a schema or form that is only consumed through it: `exporters/CsvExporter.ts` exports `CsvExporterForm`, `CsvExporterSpec` and `CsvExporter`.
- When consumers need a function API such as `defineConfig`, expose a thin function that delegates to the owner.
- Siblings import each other directly, not through their own barrel.

## Directories

A directory is named after the role of its modules, and holds only modules of that role.

| Directory | Holds | Kind |
|-----------|-------|------|
| `managers/` | App-scoped frontend services (`@provide`) | class |
| `controllers/` | Per-instance frontend state, created by a manager | class |
| `components/` | Vue files. An app with explicit routes keeps views, layouts, `partials/` and `shared/` here | vue |
| `pages/` | File-based route views. `partials/` next to a view is not a route | vue |
| `layouts/` | File-based route layouts. `partials/` next to a layout is not a route | vue |
| `global/` | App-scoped backend services and remote clients | class |
| `scoped/` (or `http/`) | Request-scoped backend services: router, auth context | class |
| unit directories (`imports/`, `workers/`) | A long-lived unit, its `XScope` and its scoped services | class |
| `packages/errors/src/main/` or `src/main/errors/` | Application errors in a dedicated npm workspace package or in a simpler app, respectively | class |
| `storage/` | Persistence classes | class |
| `domains/` | Protocol domain implementations (`OrderDomainImpl`) | class |
| `events/`, `ws/` | Event producers and consumers, WebSocket wiring | class |
| domain families (`exporters/`, `providers/`) | Domain classes of one family | class |
| `schema/`, `forms/` | Definition modules | definition |
| `helpers/`, or function-only directories such as `geometry/` or `math/` | Helper modules | helper |

- Never put a helper module in a class directory or a class module in a helper directory. Give a utility class its own class module.
- When a family grows large enough to have distinct groups, split it by subject,
  for example `exporters/documents/` and `exporters/images/`.

## Layers

Use this ordering to check a package dependency. Create a layer only when
the project has code for it.

```text
apps/                 web, admin, api, cli
  ↓
framework packages    UI kits, server stacks, editor hosts: Vue or Node aware, product-agnostic
  ↓
domain packages       the product's model
  ↓
utility packages      util and other domain-free toolkits
```

- **Utility packages** know nothing of products. Most are function-based, some are small class libraries.
- **Domain packages** hold the product's model: classes that own data and produce results. They're framework-free (no Vue, no DOM, no HTTP, no storage), so they run the same in a test, a CLI and a browser. They own their persisted formats: schemas, decoding and migration of old data. When several kinds implement the same operation, put it on their shared contract, for example `Exporter.export()`.
- **Framework packages** are reusable infrastructure that knows Vue or the server stack but no specific product.
- **Apps** are composition roots: they wire services in `App.ts`, define routes or endpoints, and hold app-specific managers, services and views. Keep business rules with the domain model. A CLI is an app too: `commands/` plus `services/`.

## Packages

```text
packages/<name>/
    package.json
    tsconfig.json
    .mocharc.json
    src/
        main/        # source, compiled to out/main
            index.ts
        test/        # *.test.ts, compiled to out/test
```

- For Vue packages consumed as source by Vite, place the source under `src/`.
- ESM only. Local imports carry the `.js` extension, and imports are sorted: packages, then local modules.
- A package exposes an explicit surface through `index.ts` and `exports` in `package.json`. Subpath exports (`@acme/util/dom`) are fine for browser-only code.
