## Root scripts

- Set `private: true`, list the workspace directories and commit the root lockfile.
- Point root TypeScript project references at every compiled package. Add references to the internal packages each project imports.
- Keep the root commands runnable from a clean checkout after `npm ci`.
- Compile `src/main/` to `out/main/`, `src/bin/` to `out/bin/` and `src/test/` to `out/test/`. Set `rootDir` to `src`. Build before running compiled tests.
- Add a `dev` command for the processes the app needs. Add a frontend build when the app ships browser assets.

```json
{
    "workspaces": ["packages/*"],
    "scripts": {
        "compile:ts": "tsc -b",
        "dev:ts": "tsc -b -w",
        "lint": "eslint .",
        "test": "npm run test --workspaces --if-present"
    }
}
```

## Workspace scripts

- Use a package-local `test` for packages with tests. Use `npm run test -w @org/package` for a focused run.
- Point published TypeScript entry points at compiled JavaScript. Include the declarations and runtime assets in the package.
- Point the npm `bin` field at `out/bin/cli.js` for `src/bin/cli.ts`. Include `out/bin` and `out/main` in the published files.
- For an uncompiled launcher such as `src/bin/tool.mjs`, point `bin` at that file. Include `src/bin` in the package and import compiled code from `../../out/main/`.
- Register argument-free command classes in `src/main/App.ts`. Bind their collaborators once and await Commander actions.
- Give the executable ownership of exit status. Let a failing command reject `run()`.

```ts
import { BaseApp } from '@flexent/stack-cli';
import { dep } from 'mesh-ioc';

import { CheckCommand } from './commands/CheckCommand.js';

export class App extends BaseApp {

    @dep() private check!: CheckCommand;

    constructor() {
        super();
        this.mesh.service(CheckCommand);
        this.program.name('app');
        this.program.command('check <dir>').action(dir => this.check.execute({ dir }));
    }

}
```

- In `src/bin/cli.ts`, import the composition root and run it.

```ts
#!/usr/bin/env node
import { App } from '../main/App.js';

await new App().run();
```
