import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { beforeEach, describe, it } from 'node:test';

import { RedisService } from '@flexent/db-redis';
import { Logger } from '@flexent/logger';
import { Config, MapConfig } from 'mesh-config';
import { Mesh } from 'mesh-ioc';

import { EventConsumer, EventDispatcher, EventProducer } from '../main/index.js';
import { RedisEventConsumer, RedisEventProducer } from '../main/redis/index.js';

describe('Redis event delivery', () => {

    class Subscriber extends EventEmitter {

        connected = false;
        channel?: string;
        fail = false;

        async connect() {
            this.connected = true;
        }

        async subscribe(channel: string) {
            assert.ok(this.connected);
            if (this.fail) {
                throw new Error('Subscription failed');
            }
            this.channel = channel;
        }

        disconnect() {
            this.connected = false;
            this.emit('end');
        }

    }

    const subscribers: Subscriber[] = [];
    const messages: string[] = [];
    const failures: string[] = [];
    let fail = false;
    const redis = {
        client: {
            async publish(channel: string, message: string) {
                assert.equal(channel, 'updates');
                messages.push(message);
            },
        },
        createClient() {
            const client = new Subscriber();
            client.fail = fail;
            subscribers.push(client);
            return client;
        },
    };

    const eventCatalog = { changed: { decode: String } };

    class AppEvents extends EventDispatcher<typeof eventCatalog> {

        readonly catalog = eventCatalog;

        protected override handleError(_error: unknown, source: string) {
            failures.push(source);
        }

    }

    function dispatcher() {
        const mesh = new Mesh();
        mesh.service(Logger);
        mesh.constant(Config, new MapConfig([['EVENTS_CHANNEL', 'updates']]));
        mesh.constant(RedisService, redis as unknown as RedisService);
        mesh.service(EventProducer, RedisEventProducer);
        mesh.service(EventConsumer, RedisEventConsumer);
        mesh.service(AppEvents);
        assert.deepEqual([...mesh.missingDeps()], []);
        return mesh.resolve(AppEvents);
    }

    beforeEach(() => {
        fail = false;
        subscribers.length = 0;
        messages.length = 0;
        failures.length = 0;
    });

    it('publishes through the shared client and subscribes on a dedicated connection', async () => {
        const events = dispatcher();
        const received: string[] = [];
        events.subscribe('changed', event => received.push(event.data));
        await events.publish('changed', 'a');
        assert.equal(subscribers.length, 0);
        await events.start();
        const subscriber = subscribers[0];
        assert.equal(subscriber.channel, 'updates');
        assert.deepEqual(messages, ['{"type":"changed","data":"a"}']);
        subscriber.emit('message', 'other', messages[0]);
        subscriber.emit('message', 'updates', messages[0]);
        await events.stop();
        assert.equal(subscriber.connected, false);
        assert.deepEqual(subscriber.eventNames(), []);
        await events.publish('changed', 'b');
        assert.equal(messages.length, 2);
        assert.deepEqual(received, ['a']);
        assert.deepEqual(failures, []);
    });

    it('releases a subscriber after failed setup', async () => {
        fail = true;
        await assert.rejects(dispatcher().start(), /Subscription failed/);
        const client = subscribers[0];
        assert.equal(client.connected, false);
        assert.deepEqual(client.eventNames(), []);
    });

    it('reports terminal disconnects and restarts with a fresh subscriber', async () => {
        const events = dispatcher();
        await events.start();
        subscribers[0].emit('end');
        await events.start();
        assert.deepEqual(failures, ['transport']);
        assert.deepEqual(subscribers[0].eventNames(), []);
        assert.equal(subscribers[1].channel, 'updates');
        await events.stop();
    });

});
