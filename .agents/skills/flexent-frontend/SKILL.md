---
name: flexent-frontend
description: Flexent Vue conventions for ViteSSG pages, RouterManager views, managers, controllers and sessions.
---

## Directory structure

The same tree applies in `packages/frontend/`, a single root `frontend/` or each `frontend/<app>/`.
Vue sources live in `src/main/` and tests in `src/test/`. The route layout depends on the router.

```text
src/
    main/
        main.ts
        App.ts
        managers/
            FooManager.ts
        controllers/
            FooController.ts
            FooItemController.ts
        sessions/
            FooEditSession.ts
        components/
            shared/
                FooPicker.vue
        stylesheets/
            index.css
            palette.json
            palette.css
            variables.css
            type.css
        helpers/
            formatting.ts
    test/
        FooManager.test.ts
```

- Bootstrap Vue in `src/main/main.ts`. Configure Vue and the application mesh in `src/main/App.ts`.
- Put app-wide managers in `src/main/managers/`. Put per-instance controllers and their subcontrollers in `src/main/controllers/`.
- Put concrete draft session classes in `src/main/sessions/`. Keep each session instance on its owning manager or controller.
- Reserve `src/main/helpers/` for standalone operations with no manager, controller or component owner.

An app uses one route tree. A RouterManager app uses `views/` and has no `pages/`. A file-based ViteSSG app uses `pages/` and has no `views/`.

### RouterManager

```text
src/
    main/
        managers/
            RouterManager.ts
        views/
            RootLayout.vue
            MainLayout.vue
            orders/
                OrdersLayout.vue
                OrdersView.vue
                OrderSettingsView.vue
                OrderSummaryView.vue
                OrderEditor.vue
```

- Register each `FooView.vue` in `src/main/managers/RouterManager.ts`. The directory groups related screens. The manager owns the URL.
- Name a parent shell `FooLayout.vue` and keep it with the views that render inside it. `RootLayout.vue` and `MainLayout.vue` sit in `views/` because they wrap `/`.
- Put screen-local components in that same directory. Move a component to `components/shared/` when a view outside the directory imports it.
- One grouping directory is enough for most apps. Add a second or third level, such as `views/orders/billing/BillingView.vue`, when the file count or the subject split makes the directory hard to scan.
- Do not create a `partials/` directory.

### ViteSSG with file-based Vue Router

```text
src/
    main/
        pages/
            index.vue
            partials/
                WelcomePanel.vue
            orders/
                index.vue
                [id].vue
                partials/
                    OrderList.vue
                    OrderSummary.vue
        components/
            layouts/
                RootLayout.vue
                MainLayout.vue
```

- Scan `src/main/pages/` with `vue-router/vite` and exclude `**/partials/**`. The exclusion is required when `partials/` is present.
- Several route files may share a directory: `index.vue` for the directory, `[id].vue` for a parameter, `settings.vue` for a sibling page. Every other Vue file in that directory lives in its `partials/`.
- Keep one grouping directory while it stays easy to scan. Nest a second or third level when the URL or the file count needs the split.
- Keep shells that are not routes in `components/layouts/` as single files. Do not add `partials/` under `components/` or `views/`.
- `partials/` exists only under `pages/`, and only in a file-based app.

### Shared frontend workspaces

- Put client modules used by multiple apps in `frontend/shared/src/main/` under the same roles. Export them through `src/main/index.ts`.
- Keep each app’s `App.ts`, navigation, views and pages in its own workspace. The shared workspace has no `pages/`, `views/` or `partials/`.
- When apps share styles, move the five files from `src/main/stylesheets/` to `frontend/stylesheets/src/main/`. Import the shared entry in each app.
- See the [workspace layout](../flexent/references/directory-structure.md) and [order screen example](../flexent/references/frontend.md).

## File examples

- Read the example for the file you are changing. Use the same source paths for a single frontend and a grouped app.
- [SPA entry, App, RouterManager and nested layouts](references/spa.md)
- [ViteSSG entry, App, file-based pages and partials](references/ssg.md)
- [API and user managers, LoadSession, controllers, EditSession and tests](references/state.md)
- [Route view, screen component, shared control, helper and barrel](references/components.md)
- [Nightshade stylesheet entry, palette input and output, variables and typography](references/stylesheets.md)

## Composition and routing

- In a Vue application, bind managers and configure Vue in `src/main/App.ts`. Extend `BaseApp` from `@flexent/stack-frontend`. Keep the boot module small.
- For a SPA, bind a `RouterManager` that installs Vue Router and owns explicit routes pointing to view components. Mount the app once through the stack.
- For ViteSSG, pass file-based routes into `ViteSSG`. Construct one App per setup callback with the supplied Vue app and router. Override `mount()` to leave rendering and hydration to ViteSSG.
- `BaseApp` binds `InputStateManager` and `NotificationManager` once per app. Pass the app mesh into libraries that share input. Bind a custom notification implementation before `start()` when the app has its own presenter.
- Open browser subscriptions after client mount. Fetch private per-user data after hydration and keep it out of prerendered pages.

## Components and CSS

- Put reusable props-and-events components in `src/main/components/shared/`. Keep app managers out of shared controls.
- In a file-based app, put non-route shells such as `MainLayout.vue` and `RootLayout.vue` in `src/main/components/layouts/`. In a RouterManager app, those shells are `FooLayout.vue` files under `views/`.
- Keep each view focused on one route. Inject the screen’s manager or provided controller in its screen-local components. Use props for values chosen by the parent.
- Use plain JavaScript with Vue’s Options API in every SFC. Keep TypeScript logic in managers and controllers. Keep computed properties free of side effects.
- Give every functional region its own component. Break long opening tags across indented lines. Put text and interpolations on their own indented lines.
- Use semantic elements and role-named PascalCase layout classes. Wrap text that belongs inside a heading or sentence in a `span`.
- Import Nightshade and the local styles from `index.css`. Edit `palette.json` and regenerate `palette.css`.
- Assign Nightshade variables in `variables.css`. Put global typography in `type.css`.

```vue
<h2 class="Heading">
    <span>
        {{ item.title }}
    </span>
</h2>
```

## Managers and controllers

- Use an app-scoped `FooManager` for each shared concern. Expose reactive fields and action methods. Provide the manager under a short alias with `@provide`.
- Inject collaborators with `dependency(this, Key)`. Sequence changes across managers in a coordinating manager. Managers call each other explicitly.
- Have the manager create a controller for each independently edited entity or open tool. Return the result of `mesh.connect(new FooController(id))`. The owner decides when to reuse and release it.
- Split complex controllers along independent lifetimes. A directory controller owns the active selection and one controller per open user. Each user controller owns its draft session.
- Give reusable subcontrollers their own input and state. A parent sequences their work and disposes listeners on teardown. Use a child mesh when several subcontrollers share per-instance dependencies.
- Wrap identity-sensitive library objects with `markRaw`. Dynamically import expensive optional tools when their feature opens.
- Keep browser storage access behind an environment-specific boundary. Decode stored drafts and preferences before using them.

## Load sessions

- Give each independently rendered asynchronous value a `LoadSession` from `@flexent/stack-frontend`. Supply a fetch operation and a stable key that includes every input affecting the result.
- Call `load(params)` to reuse a loaded value and `refresh(params)` to revalidate. Concurrent loads and refreshes for the same key share one fetch.
- Call `reload()` after a mutation or a server event invalidates the selected value. It starts a fresh read even when the previous one is pending. Call `clear()` when the owner releases the selection.
- Render initial loading separately from a refresh of an already ready value. Show errors while preserving a previously loaded value on a failed refresh.

```ts
private details = new LoadSession<UserAccount, string>({
    fetch: id => this.api.getUser(id),
    key: id => id,
});
```

## Edit sessions

- For a control that edits live state, update the owning manager or controller directly.
- Extend `EditSession<Draft>` from `@flexent/stack-frontend` when a form holds a draft that can be applied or discarded. Give each independently editable form its own session.
- Supply a stable key to `open(key, initial)`. Use a key such as `'new-account'` for a create form or the account ID for an existing account. Opening the same key resumes its draft.
- Implement `copyDraft` to detach every mutable field and `draftsEqual` to compare the editable values. Bind inputs to `draft`. Read `dirty` to decide whether to prompt before replacing or discarding work.
- Use `close()` to hide the form and retain work. Use `clear()` to discard it. Use `reset(key, initial)` for a fresh draft, including a password dialog reopened for the same account.
- Implement `saveDraft(key, submitted)` with the supplied snapshot. Override `validateDraft` when the form has validation rules. `apply()` returns false for an invalid draft and rejects on save failure so the form can offer a retry.
- The default successful save clears the submitted draft if it is still current and unmodified. Override `clearAfterApply` to keep editing. Edits made during the save remain dirty against the saved snapshot.
- When drafts must survive a page reload, let the app persist the key and editable fields and decode them at the storage boundary. Open the target with its committed value, then assign the restored draft. Dispose any persistence watcher with its owner.
- Follow the [account edit session and reopening test](references/state.md) and its [editor component](references/components.md).
