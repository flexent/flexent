import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NotificationManager } from '../main/NotificationManager.js';

describe('NotificationManager', () => {

    it('retains typed messages, replaces IDs and cancels timers on dismissal and teardown', () => {
        const tasks = new Map<number, () => void>();
        let sequence = 0;
        const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
        Object.defineProperty(globalThis, 'window', {
            configurable: true,
            value: {
                setTimeout(fn: () => void) {
                    tasks.set(++sequence, fn);
                    return sequence;
                },
                clearTimeout(id: number) {
                    tasks.delete(id);
                },
            },
        });
        try {
            const manager = new NotificationManager<{ key: string }>();
            manager.add({ id: 'sync', message: { key: 'loading' } });
            manager.add({ id: 'sync', message: { key: 'saved' }, timeout: 0 });
            assert.equal(tasks.size, 0);
            assert.deepEqual(manager.notifications.map(item => item.message.key), ['saved']);
            manager.addWarning({ key: 'offline' });
            const expire = tasks.get(sequence)!;
            expire();
            assert.deepEqual(manager.notifications.map(item => item.id), ['sync']);
            manager.addError({ key: 'retry' });
            manager.remove('sync');
            assert.equal(tasks.size, 1);
            manager.clear();
            assert.equal(tasks.size, 0);
            assert.deepEqual(manager.notifications, []);
        } finally {
            if (previous) {
                Object.defineProperty(globalThis, 'window', previous);
            } else {
                Reflect.deleteProperty(globalThis, 'window');
            }
        }
    });

});
