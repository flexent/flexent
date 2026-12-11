---
name: flexent-frontend
description: Build Flexent Vue frontends with ViteSSG or RouterManager, organize route views and partials, and assign reactive state to managers, controllers and sessions.
---

## Composition and routing

- In a Vue application, bind managers and configure Vue in `src/App.ts`. Extend `BaseApp` from `@flexent/stack-frontend`. Keep the boot module small.
- For a SPA, bind a `RouterManager` that installs Vue Router and owns explicit routes pointing to view components. Mount the app once through the stack.
- For ViteSSG, pass file-based routes into `ViteSSG`. Construct one App per setup callback with the supplied Vue app and router. Override `mount()` to leave rendering and hydration to ViteSSG.
- `BaseApp` binds `InputStateManager` and `NotificationManager` once per app. Pass the app mesh into libraries that share input. Bind a custom notification implementation before `start()` when the app has its own presenter.
- Open browser subscriptions after client mount. Fetch private per-user data after hydration and keep it out of prerendered pages.
- Keep only routable page files under `src/pages/`. Move every page partial into `src/components/<route>/partials/`.
- Share reusable client code through `frontend/shared` when multiple apps need it. Keep each app’s composition, navigation and route views local.

## Components and CSS

- Put reusable props-and-events components in `src/components/shared/`. Keep app managers out of shared controls.
- Put `MainLayout.vue`, `RootLayout.vue` and context layouts such as `OrgLayout.vue` under `src/components/layouts/`.
- For explicit routing, put each `FooView.vue` under `src/components/<route>/`. Keep each view focused on one route.
- Extract a region with a distinct job into a screen-specific `partials/FooBar.vue`. Inject the screen’s manager or provided controller there. Use props for values chosen by the parent.
- Use plain JavaScript with Vue’s Options API in every SFC. Keep TypeScript logic in managers and controllers. Keep computed properties free of side effects.
- Give every functional region its own component. Break long opening tags across indented lines. Put text and interpolations on their own indented lines.
- Use semantic elements and role-named PascalCase layout classes. Wrap text that belongs inside a heading or sentence in a `span`.
- Put `index.css`, `palette.json`, generated `palette.css`, `variables.css` and `type.css` under `src/stylesheets/`, or in `frontend/stylesheets` when shared. Import Nightshade and local styles from `index.css`. Edit the palette source and regenerate its CSS.
- Use `src/helpers/` only for standalone operations with no manager, controller or component owner.

```vue
<h2 class="Heading">
    <span>
        {{ transaction.title }}
    </span>
</h2>
```

## Managers and controllers

- Use an app-scoped `FooManager` for each shared concern. Expose reactive fields and action methods. Provide the manager under a short alias with `@provide`.
- Inject collaborators with `dependency(this, Key)`. Sequence changes across managers in a coordinating manager. Managers call each other explicitly.
- Have the manager create a controller for each independently edited entity or open tool. Return the result of `mesh.connect(new FooController(id))`. The owner decides when to reuse and release it.
- Split complex controllers along independent lifetimes. Spoolkeeper’s transaction controller owns a stock-preview session. Nightshade’s canvas owns pan, selection and viewport services, and creates a controller per canvas object.
- Give reusable subcontrollers their own input and state. A parent sequences their work and disposes listeners on teardown. Use a child mesh when several subcontrollers share per-instance dependencies.
- Wrap identity-sensitive library objects with `markRaw`. Dynamically import expensive optional tools when their feature opens.
- Keep browser storage access behind an environment-specific boundary. Decode stored drafts and preferences before using them.

## Load sessions

- Give each independently rendered asynchronous value a `LoadSession` from `@flexent/stack-frontend`. Supply a fetch operation and a stable key that includes every input affecting the result.
- Call `load(params)` to reuse a loaded value and `refresh(params)` to revalidate. Concurrent loads and refreshes for the same key share one fetch.
- Call `reload()` after a mutation or a server event invalidates the selected value. It starts a fresh read even when the previous one is pending. Call `clear()` when the owner releases the selection.
- Render initial loading separately from a refresh of an already ready value. Show errors while preserving a previously loaded value on a failed refresh.

```ts
private preview = new LoadSession<StockChange[], string>({
    fetch: id => this.api.loadPreview(id),
    key: id => id,
});
```

## Edit sessions

- Use when a form holds a draft that can be applied or discarded. Only use when the feature calls for it, don't add blindly.
- For a control that edits live state, update the owning manager or controller directly.
- Extend `EditSession<Draft>` from `@flexent/stack-frontend` when a form holds a draft that can be applied or discarded. Give each independently editable form its own session.
- Supply a stable key to `open(key, initial)`. Use a key such as `'new-account'` for a create form or the account ID for an existing account. Opening the same key resumes its draft.
- Implement `copyDraft` to detach every mutable field and `draftsEqual` to compare the editable values. Bind inputs to `draft`. Read `dirty` to decide whether to prompt before replacing or discarding work.
- Use `close()` to hide the form and retain work. Use `clear()` to discard it. Use `reset(key, initial)` for a fresh draft, including a password dialog reopened for the same account.
- Implement `saveDraft(key, submitted)` with the supplied snapshot. Override `validateDraft` when the form has validation rules. `apply()` returns false for an invalid draft and rejects on save failure so the form can offer a retry.
- The default successful save clears the submitted draft if it is still current and unmodified. Override `clearAfterApply` to keep editing. Edits made during the save remain dirty against the saved snapshot.
- When drafts must survive a page reload, let the app persist the key and editable fields and decode them at the storage boundary. Open the target with its committed value, then assign the restored draft. Dispose any persistence watcher with its owner.

```ts
export class AccountNameEditor extends EditSession<string> {

    private api = dependency(this, ApiManager);

    protected copyDraft(name: string) {
        return name;
    }

    protected draftsEqual(left: string, right: string) {
        return left === right;
    }

    protected override validateDraft(name: string) {
        return name.trim().length > 0;
    }

    protected async saveDraft(accountId: string, name: string) {
        await this.api.renameAccount(accountId, name);
    }

}
```
