## Loading and editing users

- The [users view](components.md) supports editing several accounts without losing unsaved changes.
- The manager owns the list. A directory controller owns the active selection and one child per edited user. Each child owns its own uncommitted name.
- Use this extra layer when several drafts can coexist. For a single popup the manager can own one edit session directly.

### `src/main/managers/ApiManager.ts`

- Construct the HTTP client once. This [SPA](spa.md) imports its protocol workspace as `@app/proto`.
- The example assumes a `UserAccount` model with `id` and `displayName`. Its domain lists accounts and updates a name by ID.

```ts
import { apiProtocol } from '@app/proto';
import { HttpClient } from '@flexent/protocomm';

export class ApiManager {

    readonly http = new HttpClient(apiProtocol, {
        baseUrl: new URL('/api', window.location.origin).href,
    }).client;

}
```

### `src/main/managers/UserManager.ts`

- One list belongs to the current account. Clear it and its draft owners on sign-out. Include filters in the key if the endpoint takes filters.
- Handle save and reload failures separately. A failed refresh after a successful write must leave the write committed.

```ts
import { UserAccount } from '@app/proto';
import { init } from '@flexent/init-decorator';
import { handleError, LoadSession, provide } from '@flexent/stack-frontend';
import { dependency, Mesh } from 'mesh-ioc';

import { UserDirectoryController } from '../controllers/UserDirectoryController.js';
import { ApiManager } from './ApiManager.js';

@provide('users')
export class UserManager {

    private mesh = dependency(this, Mesh);
    private api = dependency(this, ApiManager);

    directory!: UserDirectoryController;
    readonly list = new LoadSession<UserAccount[]>({
        key: () => 'users',
        fetch: async () => {
            const result = await this.api.http.UserAccount.listUserAccounts({});
            return result.items;
        },
    });

    @init()
    init() {
        this.directory = this.mesh.connect(new UserDirectoryController());
    }

    @handleError({
        message: 'Could not load users',
        consume: true,
    })
    async loadUsers() {
        await this.list.load();
    }

    @handleError({
        message: 'Could not save this user',
        consume: true,
    })
    async saveUser() {
        const editor = this.directory.active?.editor;
        if (editor && await editor.apply()) {
            await this.reloadUsers();
        }
    }

    clear() {
        this.list.clear();
        this.directory.clear();
    }

    @handleError({
        message: 'User saved, but the list could not refresh',
        consume: true,
    })
    private async reloadUsers() {
        await this.list.reload();
    }

}
```

### `src/main/controllers/UserDirectoryController.ts`

- Keep the instance returned by `connect`. Reopening Alice after editing Bob must find Alice’s original controller.

```ts
import { dependency, Mesh } from 'mesh-ioc';

import { UserController } from './UserController.js';

export class UserDirectoryController {

    private mesh = dependency(this, Mesh);
    private editors = new Map<string, UserController>();

    active?: UserController;

    editUser(id: string, displayName: string) {
        this.active?.editor.close();
        let user = this.editors.get(id);
        if (!user) {
            user = this.mesh.connect(new UserController(id));
            this.editors.set(id, user);
        }
        this.active = user;
        user.open(displayName);
    }

    clear() {
        for (const user of this.editors.values()) {
            user.editor.clear();
        }
        this.editors.clear();
        this.active = undefined;
    }

}
```

### `src/main/controllers/UserController.ts`

- The constructor takes the account ID. Connect collaborators after the controller itself has a mesh.

```ts
import { dependency, Mesh } from 'mesh-ioc';

import { UserEditSession } from '../sessions/UserEditSession.js';

export class UserController {

    private mesh = dependency(this, Mesh);
    editor!: UserEditSession;

    constructor(readonly id: string) {}

    open(displayName: string) {
        this.editor ??= this.mesh.connect(new UserEditSession());
        this.editor.open(this.id, { displayName });
    }

}
```

### `src/main/sessions/UserEditSession.ts`

- The draft contains only fields the form can change. Copy nested mutable fields individually if the form grows.
- Save the submitted snapshot. The user may continue typing during the request.

```ts
import { EditSession } from '@flexent/stack-frontend';
import { dependency } from 'mesh-ioc';

import { ApiManager } from '../managers/ApiManager.js';

interface UserDraft {
    displayName: string;
}

export class UserEditSession extends EditSession<UserDraft> {

    private api = dependency(this, ApiManager);

    protected copyDraft(draft: UserDraft) {
        return { displayName: draft.displayName };
    }

    protected draftsEqual(left: UserDraft, right: UserDraft) {
        return left.displayName === right.displayName;
    }

    protected override validateDraft(draft: UserDraft) {
        return draft.displayName.trim().length > 0;
    }

    protected async saveDraft(id: string, submitted: UserDraft) {
        await this.api.http.UserAccount.updateUserAccount({
            id,
            spec: { displayName: submitted.displayName },
        });
    }

}
```

### `src/test/UserManager.test.ts`

- Test closing, switching identities, reopening and discarding through the public controller API. This example retains drafts in memory for the current app lifetime.

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Mesh } from 'mesh-ioc';

import { UserManager } from '../main/managers/UserManager.js';

test('a hidden draft survives switching users until discarded', () => {
    const users = new Mesh().connect(new UserManager());
    users.init();
    const directory = users.directory;
    directory.editUser('a', 'Alice');
    const editor = directory.active!.editor;
    editor.draft = { displayName: 'Al' };
    editor.close();
    directory.editUser('b', 'Bob');
    assert.equal(directory.active!.editor.draft?.displayName, 'Bob');
    directory.editUser('a', 'Alice');
    assert.equal(directory.active!.editor.draft?.displayName, 'Al');
    editor.clear();
    directory.editUser('a', 'Alice');
    assert.equal(directory.active!.editor.draft?.displayName, 'Alice');
});
```
