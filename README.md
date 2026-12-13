# Flexent — frameworkless application toolkit

Flexent is a toolkit for building scalable applications using the powers of Object Oriented Programming and Inversion of Control.

## Core Principles

- **Frameworkless design.** The cornerstone design principle of Flexent: there is no framework, no single rigid structure that assumes what the application does and forces everything to be done in a specific way.

  The only universal assumption is that applications are structured with classes.

- **Component-based architecture.** Applications are built using **components** — small focused classes, each addressing a specific application concern. Components are registered centrally in IoC container and can be injected into other components as dependencies.

- **Runtime-agnostic.** Flexent is designed for building fundamentally different applications: frontend, backend, CLI, scripts, background tasks, etc. The same OOP/IoC approach works equally well for applications of any kind and nature.

- **Optional stacks.** Choose the packages the application needs. Projects that adopt the Flexent methodology follow its shared conventions and the microconventions of each package.

- **Database services.** Bind [MongoDB](packages/db-mongo/README.md), [PostgreSQL](packages/db-postgres/README.md) or [Redis](packages/db-redis/README.md) in the app mesh. Install only the services and drivers the app uses.

- **Application events.** [`@flexent/event-dispatcher`](packages/event-dispatcher/README.md) delivers typed events across replicas through Redis or PostgreSQL and supports in-memory delivery. Applications decide which events reach workers, caches or WebSocket clients.

## Methodology

Frameworkless doesn't mean structureless. [`@flexent/methodology`](./packages/methodology/README.md) describes how Flexent applications are organized: module kinds, directory roles, package layers, state ownership, naming, and recipes for common app shapes. `@flexent/eslint-config` enforces the parts a linter can check.

The methodology ships in a form coding agents can use directly: always-on rules for `AGENTS.md`, plus skills for shared conventions, backend services and Vue frontends.

```sh
npm i --save-dev @flexent/methodology
```

## Why?

Flexent is built on decades of experience in building _different_ kinds of applications and observing overarching similarities in how complexity grows and how efficient patterns emerge.

While there is no silver bullet, Flexent embraces universal ideas that have survived the test of time:

- **Separation of concerns.** Each component has a single, clearly defined responsibility, making systems easier to reason about, test and evolve.
- **Design by contract.** Components communicate through explicit interfaces and well-defined expectations rather than implicit runtime behavior.
- **Inversion of control / Dependency injection.** Components are not responsible for instantiating and resolving their dependencies. Instead, they declare what they need and let the container fill in the blanks.

## Examples

> Instead of thousands of words,

The following snippets show the feel of a Flexent application. They follow the methodology: one class per module by default, a directory per role, and schemas at every boundary.

### Node.js backend

```ts
// src/main/storage/UserStorage.ts
export class UserStorage {

    @dep() private sql!: SqlClient;

    async listUsers(limit: number, offset: number): Promise<User[]> {
        const rows = await this.sql.query('SELECT * FROM users LIMIT ? OFFSET ?', [limit, offset]);
        return rows.map(row => UserSchema.decode(row));
    }

    async createUser(user: User): Promise<void> {
        await this.sql.query('INSERT INTO users (id, name, email) VALUES (?, ?, ?)', [user.id, user.name, user.email]);
    }

}
```

```ts
// src/main/http/UserRouter.ts
export class UserRouter {

    @dep() private userStorage!: UserStorage;

    @Get({ path: '/users' })
    async listUsers(
        @QueryParam('limit', { schema: { type: 'number', default: 10 } }) limit: number,
        @QueryParam('offset', { schema: { type: 'number', default: 0 } }) offset: number,
    ) {
        const users = await this.userStorage.listUsers(limit, offset);
        return { users };
    }

    @Post({ path: '/users' })
    async createUser(
        @BodyParam('name', { schema: { type: 'string' } }) name: string,
        @BodyParam('email', { schema: { type: 'string' } }) email: string,
    ) {
        const id = randomUUID();
        await this.userStorage.createUser({
            id,
            name,
            email,
        });
        return { id };
    }

}
```

```ts
// src/main/App.ts
export class App extends BaseApp {

    constructor() {
        super();
        this.mesh.service(UserStorage);
        this.mesh.service(UserRouter);
    }

}
```

### Vue 3 frontend

```ts
// src/main/App.ts
export class App extends BaseApp {

    constructor(vue: VueApp) {
        super(vue);
        this.mesh.service(NotificationsManager);
        this.mesh.service(UserManager);
    }

}
```

`BaseApp` from `@flexent/stack-frontend` makes every service reactive and provides each `@provide`d class to Vue. It includes a window-scoped input subscription and an app-scoped notification queue. See the [built-in managers](packages/stack-vue/README.md#built-in-managers).

```ts
// src/main/managers/UserManager.ts
@provide('userManager')
export class UserManager {

    private notifications = dependency(this, NotificationsManager);

    users: User[] = [];
    loading = false;

    async refreshUsers() {
        this.loading = true;
        try {
            const res = await fetch('/users');
            this.users = UserListSchema.decode(await res.json()).users;
        } catch (error: any) {
            this.notifications.addNotification(NotificationLevel.ERROR, `Failed to refresh users: ${error?.message}`);
        } finally {
            this.loading = false;
        }
    }

}
```

```ts
// src/main/managers/NotificationsManager.ts
export enum NotificationLevel {
    INFO = 'info',
    WARN = 'warn',
    ERROR = 'error',
}

export interface Notification {
    id: string;
    level: NotificationLevel;
    message: string;
}

@provide('notifications')
export class NotificationsManager {

    notifications: Notification[] = [];

    addNotification(level: NotificationLevel, message: string, timeout = 5000) {
        const id = crypto.randomUUID();
        this.notifications.push({
            id,
            level,
            message,
        });
        setTimeout(() => this.removeNotification(id), timeout);
    }

    removeNotification(id: string) {
        this.notifications = this.notifications.filter(notification => notification.id !== id);
    }

}
```

```vue
<!-- src/main/components/users/UsersView.vue -->
<script>
export default {

    inject: ['userManager'],

    mounted() {
        this.userManager.refreshUsers();
    },

};
</script>
```

Vite (esbuild) doesn't emit decorator metadata, so frontend code injects with `dependency(this, X)`. Node backends use `@dep()`.

## Is this the right fit?

Flexent is not for everyone — and that’s intentional. It may resonate with you if you recognize yourself in one or more of the following situations.

### You’ve outgrown your current framework

It is common to start with a popular framework and get productive very quickly.

Later you find yourself working around its assumptions more than benefiting from them — adding layers, escape hatches, and custom glue just to make your application fit the framework's mold.

You want to be in control of your application architecture, not be limited by the framework’s assumptions.

### Your code feels like 1% of what's running in your application

Your framework invites you to `// TODO write your code here`, amid a sea of boilerplate and hidden abstractions you don't fully understand.

This feeling becomes even more pronounced in full-stack frameworks, where so many concerns are encapsulated inside an opaque runtime, that even implications of various aspects of your own code are not immediately obvious.

### You want a unified architectural model across frontend and backend

You value having the same mental model — class-based composition, dependency injection, design by contract — regardless of whether you’re building a server, a UI, a command line tool or a background process. You want to use the same mental model, same structural conventions, same means of communication between components.

### You see conventions as tools, not constraints

You appreciate sensible defaults and shared patterns, but want the freedom to replace, extend, or completely redefine them when your application demands it.
