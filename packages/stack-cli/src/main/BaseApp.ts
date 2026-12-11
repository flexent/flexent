import 'reflect-metadata';

import { Command } from 'commander';
import { Mesh } from 'mesh-ioc';

/** Owns the CLI mesh and waits for command actions to finish. */
export abstract class BaseApp {

    protected readonly mesh = new Mesh('CliApp');
    protected readonly program = new Command();

    constructor() {
        this.mesh.connect(this);
    }

    async run(argv = process.argv.slice(2)): Promise<void> {
        await this.program.parseAsync(argv, { from: 'user' });
    }

}
