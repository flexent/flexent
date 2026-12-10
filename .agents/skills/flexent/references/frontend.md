# Frontend

Flexent Vue apps use the Options API for presentation and mesh-ioc for application services.

## No `<script setup>`, no composables

The Options API keeps components declarative: `props`, `data`, `computed`, `methods`, `watch`. Logic that would become a composable is a class instead: a manager (app-scoped) or a controller (created by a manager). That keeps one programming model from the domain package up to the template.

## App composition

`App.ts` is the composition root, where app-scoped services are bound:

```ts
export class App extends BaseApp {

    constructor(vue: VueApp) {
        super(vue);
        this.mesh.service(NotesManager);
        this.mesh.service(EditorManager);
        this.mesh.service(SearchManager);
        this.mesh.service(WorkspaceManager);
    }

}
```

`BaseApp` (from `@flexent/stack-vue`) installs a mesh middleware that makes application instances reactive and keeps `Mesh` instances raw, and `provideAll` exposes every `@provide`d class to Vue.

## Managers

A manager is an app-scoped class that owns one concern.

```ts
@provide('editor')
export class EditorManager {

    private notes = dependency(this, NotesManager);

    draft = '';
    errorMessage?: string;

    saveDraft() { … }

}
```

- Name it `XManager`, and give it a short provide alias (`'editor'`, `'notes'`).
- Use `dependency(this, X)` in Vite apps, since esbuild doesn't emit decorator metadata.
- Public fields are the view model. Views read them directly.
- Methods are verbs. Views call them directly from templates.
- Managers never watch each other. When one action must touch several managers, a coordinating manager sequences them (`WorkspaceManager.openNote` → `notes`, `editor`, `search`).
- Persist preferences with the [storage helper](#storage-helper). Never call `localStorage` with hand-rolled try/catch.

## Controllers

A controller is per-instance state with dependencies, for objects with independent lifetimes (one per upload, chat or open document). A manager creates it and connects it to the app mesh, so its `dependency(this, X)` fields reach managers directly:

```ts
@provide('uploads')
export class UploadManager {

    private mesh = dependency(this, Mesh);

    createUploadController(fileId: string) {
        const controller = new UploadController(fileId);
        return this.mesh.connect(controller);
    }

}
```

- Views get controllers from a manager (`this.uploads.createUploadController(id)`) and never construct them. When a controller must outlive the view, the manager keeps it in a `Map` and owns its teardown.
- Use the value `mesh.connect` returns: it's the reactive instance.
- If a controller grows into several collaborating classes, use the
  [scope criteria](./ioc.md#connect-or-scope) to decide how the manager creates them.

## Views, layouts, partials, components

A Vue file is one of four kinds.

| Role | Responsibility | Data access |
|------|----------------|-------------|
| View | Renders one route. May host child routes in `<RouterView>`. | Injects managers |
| Layout | Provides shared navigation, loading and error states for child routes. | Injects managers |
| Partial | Renders one part of a particular view or layout. | Injects that screen's manager. Accepts values supplied by the parent, such as the item in a list. |
| Shared component | Provides reusable UI across screens. | Receives props and emits events |

With explicit routes, group views and layouts by screen under `components/`.
Keep a screen's partials beside it in `partials/`. A component name is at
least two words (`NoteToolbar.vue`, `NoteItem.vue`), and a partial does not
repeat the route. `MainLayout` and a landmark such as `Footer` are the rare
exceptions. Put components used across screens in `shared/`.

```text
components/
  MainLayout.vue
  shared/
    TagPicker.vue
  notes/
    partials/
      NoteItem.vue
      NoteToolbar.vue
    NoteView.vue
```

Give each independently navigable screen its own route and view. Switching
the work area between two screens is two routes under one layout.

With file-based routing, follow the router’s conventions for views and layouts.
Configure the route scan to exclude colocated `partials/` directories.
Keep shared components in `components/`.

```text
pages/
  index.vue
  notes/
    [id].vue
    partials/
      NoteBody.vue
layouts/
  MainLayout.vue
  partials/
    TopBar.vue
components/
  TagPicker.vue
```

Extract a distinct region of a screen as a partial. Extract a shared component
when the same UI can serve several contexts through props and events.

## Templates

- Use the design system's controls and semantic HTML for actions, headings and
  labels. For a generic layout wrapper, use a `div` with a PascalCase class
  that describes its role, such as `Loading` or `Hint`.
- Use `span` for a run of text within a sentence or heading.
- Put text and interpolations on their own indented lines.

```vue
<div class="Loading">
    Loading catalog…
</div>
```

When whitespace is part of the displayed value, use a text binding such as
`v-text` on a dedicated element. Template indentation then stays out of the value.

## Reactivity

- The app mesh makes managers reactive. Vue can also proxy objects accessed through their reactive fields.
- Use `markRaw` on a third-party instance before assigning it to reactive state
  when that instance needs its original identity or manages its own updates.
- Load an expensive optional feature through a dynamic import at the point
  of use. Configure `restrictImports()` for the packages and eager modules
  that could pull it back into the initial bundle.
- Keep computed getters free of side effects. Put changes in the action that
  owns them.
- Use an identity key when switching records should discard the child's local
  state. A key change remounts the component and can discard an unsaved draft.

## Storage helper

Route browser storage access through the project's `storage.ts` helper.
Treat successfully parsed JSON as `unknown` until the preference schema
decodes it. Let that schema supply defaults for missing preferences.

Choose error handling according to what callers promise. A best-effort
preference may use a default when storage is unavailable. When a screen promises to save user data, propagate a failed write
so the screen can report the failure.
