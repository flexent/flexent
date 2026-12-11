import assert from 'node:assert/strict';

import { LoadSession } from '../main/LoadSession.js';

describe('LoadSession', () => {

    it('coalesces requests, reuses loaded values and preserves them after a failed refresh', async () => {
        const first = Promise.withResolvers<string>();
        let calls = 0;
        const session = new LoadSession<string>({
            fetch: () => ++calls === 1 ? first.promise : Promise.reject(new Error('offline')),
            key: () => 'catalog',
        });
        const pending = session.load();
        assert.equal(session.load(), pending);
        first.resolve('first');
        await pending;
        await session.load();
        assert.equal(calls, 1);
        await assert.rejects(session.reload(), /offline/);
        assert.equal(session.ready, true);
        assert.equal(session.value, 'first');
        assert.equal(session.loading, false);
        assert.ok(session.error instanceof Error);
    });

    it('discards late results after selection changes and clear', async () => {
        const first = Promise.withResolvers<string>();
        const second = Promise.withResolvers<string>();
        const session = new LoadSession<string, string>({
            fetch: id => id === 'first' ? first.promise : second.promise,
            key: id => id,
        });
        const stale = session.load('first');
        const current = session.load('second');
        first.reject(new Error('stale'));
        await stale;
        assert.equal(session.loading, true);
        assert.equal(session.error, undefined);
        session.clear();
        second.resolve('second');
        await current;
        assert.equal(session.ready, false);
        assert.equal(session.value, undefined);
        await session.reload();
    });

});
