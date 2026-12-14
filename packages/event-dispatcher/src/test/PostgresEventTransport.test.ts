import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { beforeEach, describe, it } from 'node:test';

import { PostgresService } from '@flexent/db-postgres';
import { Logger } from '@flexent/logger';
import { Config, MapConfig } from 'mesh-config';
import { Mesh } from 'mesh-ioc';

import { EventConsumer, EventDispatcher, EventProducer } from '../main/index.js';
import { PostgresEventConsumer, PostgresEventProducer } from '../main/postgres/index.js';

describe('Postgres event delivery', () => {

    class Listener extends EventEmitter {

        statements: string[] = [];
        releases: boolean[] = [];
        fail = false;

        async query(sql: string) {
            this.statements.push(sql);
            if (this.fail) {
                throw new Error('Query failed');
            }
        }

        release(discard = false) {
            this.releases.push(discard);
        }

    }

    const channel = 'Events "live"';
    let client: Listener;
    let failures: string[];
    const pool = {
        async connect() {
            return client;
        },
        async query(sql: string, values: string[]) {
            assert.equal(sql, 'SELECT pg_notify($1, $2)');
            assert.equal(values[0], channel);
            client.emit('notification', {
                channel,
                payload: values[1],
            });
        },
    };

    const eventCatalog = { changed: { decode: String } };

    class AppEvents extends EventDispatcher<typeof eventCatalog> {

        readonly catalog = eventCatalog;

        protected override handleError(_error: unknown, source: string) {
            failures.push(source);
        }

    }

    function dispatcher(name = channel) {
        const mesh = new Mesh();
        mesh.service(Logger);
        mesh.constant(Config, new MapConfig([['EVENTS_CHANNEL', name]]));
        mesh.constant(PostgresService, { pool } as unknown as PostgresService);
        mesh.service(EventProducer, PostgresEventProducer);
        mesh.service(EventConsumer, PostgresEventConsumer);
        mesh.service(AppEvents);
        assert.deepEqual([...mesh.missingDeps()], []);
        return mesh.resolve(AppEvents);
    }

    beforeEach(() => {
        client = new Listener();
        failures = [];
    });

    it('quotes LISTEN identifiers, parameterizes publication and releases a clean client', async () => {
        const events = dispatcher();
        const received: string[] = [];
        events.subscribe('changed', event => received.push(event.data));
        await events.start();
        client.emit('notification', {
            channel: 'other',
            payload: 'not JSON',
        });
        await events.publish('changed', 'a');
        await events.stop();
        assert.deepEqual(client.statements, ['LISTEN "Events ""live"""', 'UNLISTEN "Events ""live"""']);
        assert.deepEqual(client.releases, [false]);
        assert.deepEqual(client.eventNames(), []);
        assert.deepEqual(received, ['a']);
        assert.deepEqual(failures, []);
    });

    it('rejects empty, truncated or invalid channels', async () => {
        for (const name of ['', 'bad\0name', 'é'.repeat(32)]) {
            const events = dispatcher(name);
            await assert.rejects(events.start(), /channel/);
            await assert.rejects(events.publish('changed', 'a'), /channel/);
        }
    });

    const phases: ('start' | 'stop')[] = ['start', 'stop'];
    for (const phase of phases) {
        it('discards the connection after a failed ' + phase, async () => {
            const events = dispatcher();
            if (phase === 'stop') {
                await events.start();
            }
            client.fail = true;
            await assert.rejects(events[phase](), /Query failed/);
            await events.stop();
            assert.deepEqual(client.releases, [true]);
            assert.deepEqual(client.eventNames(), []);
        });
    }

    it('discards a broken listener exactly once and allows a fresh subscription', async () => {
        const events = dispatcher();
        await events.start();
        client.emit('error', new Error('connection lost'));
        client.emit('end');
        await events.stop();
        assert.deepEqual(failures, ['transport']);
        assert.deepEqual(client.releases, [true]);
        assert.deepEqual(client.eventNames(), []);
        assert.equal(client.statements.length, 1);
        client = new Listener();
        await events.start();
        await events.stop();
        assert.deepEqual(client.releases, [false]);
    });

});
