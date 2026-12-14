import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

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

    it('reloads after a mutation even when a read for the same key is in flight', async () => {
        const before = Promise.withResolvers<string>();
        const after = Promise.withResolvers<string>();
        let calls = 0;
        const session = new LoadSession<string>({
            fetch: () => ++calls === 1 ? before.promise : after.promise,
            key: () => 'users',
        });
        const stale = session.load();
        await Promise.resolve();
        const current = session.reload();
        assert.equal(session.refresh(), current);
        after.resolve('updated');
        await current;
        before.resolve('stale');
        await stale;
        assert.equal(calls, 2);
        assert.equal(session.value, 'updated');
        assert.equal(session.ready, true);
    });

    it('recomputes the key when reloading mutable filters', async () => {
        const session = new LoadSession<string, { status: string }>({
            fetch: filters => Promise.resolve(filters.status),
            key: filters => filters.status,
        });
        const filters = { status: 'open' };
        await session.load(filters);
        filters.status = 'closed';
        await session.reload();
        assert.equal(session.value, 'closed');
        await session.load({ status: 'open' });
        assert.equal(session.value, 'open');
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
