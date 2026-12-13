## A view, its partials and a reusable control

- Inject the user manager in the route and dialog. The [directory controller](state.md) keeps each draft alive when a dialog closes.
- Keep the route component responsible for composition. Give each functional region its own file.

### `src/main/components/users/UsersView.vue`

```vue
<template>
    <section class="UsersView">
        <h2>
            Users
        </h2>
        <UserPicker
            :items="users.list.value || []"
            @select="users.directory.editUser($event.id, $event.displayName)" />
        <UserEditor v-if="users.directory.active?.editor.active" />
    </section>
</template>

<script>
import UserPicker from '../shared/UserPicker.vue';
import UserEditor from './partials/UserEditor.vue';

export default {
    components: {
        UserEditor,
        UserPicker,
    },

    inject: ['users'],

    mounted() {
        this.users.loadUsers();
    },
};
</script>
```

### `src/main/components/users/partials/UserEditor.vue`

- Bind directly to the draft. Closing preserves it. Discarding clears it. Save delegates to the manager.

```vue
<template>
    <ModalOverlay @hide="editor.close()">
        <ToolPanel @click.stop>
            <InputText
                v-model="editor.draft.displayName"
                label="Display name" />
            <Btn
                label="Save"
                :disabled="editor.saving || !editor.dirty || !editor.isValid()"
                @click="users.saveUser()" />
            <Btn
                label="Discard"
                :disabled="editor.saving"
                @click="editor.clear()" />
        </ToolPanel>
    </ModalOverlay>
</template>

<script>
export default {
    inject: ['users'],

    computed: {
        editor() {
            return this.users.directory.active.editor;
        },
    },
};
</script>
```

### `src/main/components/shared/UserPicker.vue`

- Supply items through props. Emit the selected item. Keep the picker independent of managers and routes.

```vue
<template>
    <div class="UserPicker">
        <button
            v-for="user in items"
            :key="user.id"
            type="button"
            @click="$emit('select', user)">
            {{ user.displayName }}
        </button>
    </div>
</template>

<script>
export default {
    props: {
        items: {
            type: Array,
            required: true,
        },
    },

    emits: ['select'],
};
</script>
```

### `src/main/helpers/formatting.ts`

- Use an app-local helper only for a display convention shared by unrelated screens. Pass in the translated label for a missing login.

```ts
export function formatLastLogin(timestamp: number | null, locale: string, neverLabel: string) {
    if (timestamp == null) {
        return neverLabel;
    }
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(timestamp);
}
```

### `frontend/shared/src/main/index.ts`

- When two apps use the picker, move it to `frontend/shared/src/main/components/shared/UserPicker.vue`. Import it from the shared package in each app. Keep the editor with its route.

```ts
export { default as UserPicker } from './components/shared/UserPicker.vue';
```
