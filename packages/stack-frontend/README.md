# @flexent/stack-frontend

The frontend stack exports Vue’s [BaseApp and its built-in managers](../stack-vue/README.md#built-in-managers), `LoadSession`, `EditSession` and `handleError`.

## Reporting an action error

Decorate an async method on a mesh-connected object. On failure it sends the message to the app’s `NotificationManager` and rethrows the original error. A caller such as `EditSession` can still retain its draft and offer a retry.

```ts
@handleError({ message: 'Could not save this account' })
async saveAccount() {
    await this.api.saveAccount(this.draft);
}
```

Use `consume: true` on a terminal UI action returning `Promise<void>` when the notification completes error handling. Supply `mapError(error)` to select an app-specific message or translation key. Returning `undefined` uses the configured `message`. Routing and authentication recovery belong to the app.
