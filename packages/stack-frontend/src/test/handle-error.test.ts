import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Mesh } from 'mesh-ioc';

import { handleError, NotificationManager } from '../main/index.js';

const failure = new Error('Rejected');

class Actions {

    @handleError({ message: 'Save failed' })
    async save(fail: boolean) {
        if (fail) {
            throw failure;
        }
        return 42;
    }

    @handleError({
        message: 'Load failed',
        mapError: error => error instanceof Error ? error.message : undefined,
        consume: true,
    })
    async click(): Promise<void> {
        throw failure;
    }

}

describe('handleError', () => {

    it('preserves action results and rejections, and only consumes an explicitly handled action', async () => {
        const mesh = new Mesh();
        mesh.service(NotificationManager);
        const actions = mesh.connect(new Actions());
        assert.equal(await actions.save(false), 42);
        await assert.rejects(actions.save(true), error => error === failure);
        await actions.click();
        assert.deepEqual(mesh.resolve(NotificationManager).notifications.map(n => n.message), [
            'Save failed', 'Rejected',
        ]);
    });

});
