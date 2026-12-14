import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dep } from 'mesh-ioc';

import { BaseApp } from '../main/index.js';

class EchoCommand {

    async execute(value: string) {
        if (value === 'fail') {
            throw new Error('Echo failed');
        }
        return value;
    }

}

class App extends BaseApp {

    @dep() private echo!: EchoCommand;

    output = '';

    constructor() {
        super();
        this.mesh.service(EchoCommand);
        this.program.command('echo <value>').action(async value => {
            this.output = await this.echo.execute(value);
        });
    }

}

describe('CLI application', () => {

    it('awaits injected commands and propagates command failures to the entry point', async () => {
        const app = new App();
        await app.run(['echo', 'hello']);
        assert.equal(app.output, 'hello');
        await assert.rejects(app.run(['echo', 'fail']), /Echo failed/);
    });

});
