import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { beforeEach, describe, it } from 'node:test';

import { Logger } from '@flexent/logger';
import { dep, Mesh } from 'mesh-ioc';

import {
    EventConsumer,
    EventDispatcher,
    EventProducer,
    EventReceiver,
    EventTransport,
    InMemoryEventTransport,
} from '../main/index.js';

describe('EventDispatcher', () => {

    const eventCatalog = {
        changed: {
            decode(value: unknown) {
                if (!value || typeof value !== 'object' || !('id' in value) || typeof value.id !== 'string') {
                    throw new Error('Expected an id');
                }
                return { id: value.id };
            },
        },
        count: {
            decode(value: unknown) {
                if (typeof value !== 'number') {
                    throw new Error('Expected a number');
                }
                return value;
            },
        },
    };

    let transport: InMemoryEventTransport;
    let failures: string[];

    class AppEvents extends EventDispatcher<typeof eventCatalog> {

        readonly catalog = eventCatalog;

    }

    class RecordingLogger extends Logger {

        override error(message: string) {
            failures.push(message);
        }

    }

    function replica(delivery: EventTransport = transport) {
        const mesh = new Mesh();
        mesh.service(Logger, RecordingLogger);
        mesh.constant(EventProducer, delivery);
        mesh.constant(EventConsumer, delivery);
        mesh.service(AppEvents);
        assert.deepEqual([...mesh.missingDeps()], []);
        return mesh.resolve(AppEvents);
    }

    beforeEach(() => {
        const mesh = new Mesh();
        mesh.service(InMemoryEventTransport);
        transport = mesh.resolve(InMemoryEventTransport);
        failures = [];
    });

    it('can bind an app transport directly to an existing event source', async () => {
        class AppTransport extends EventTransport {

            @dep() private source!: EventEmitter;

            async publish(message: string) {
                this.source.emit('update', message);
            }

            async subscribe(receiver: EventReceiver) {
                const handle = (message: string) => receiver.receive(message);
                this.source.on('update', handle);
                return async () => {
                    this.source.off('update', handle);
                };
            }

        }

        const mesh = new Mesh();
        mesh.service(Logger, RecordingLogger);
        mesh.service(EventEmitter);
        mesh.service(AppTransport);
        mesh.alias(EventProducer, AppTransport);
        mesh.alias(EventConsumer, AppTransport);
        mesh.service(AppEvents);
        assert.deepEqual([...mesh.missingDeps()], []);
        const events = mesh.resolve(AppEvents);
        const received: number[] = [];
        events.subscribe('count', event => received.push(event.data));
        await events.start();
        await events.publish('count', 1);
        await events.stop();
        await events.publish('count', 2);
        assert.deepEqual(received, [1]);
        assert.deepEqual(failures, []);
    });

    it('sends one schema-filtered copy to each listening replica including the origin', async () => {
        const first = replica();
        const second = replica();
        const input = {
            id: 'a',
            privateField: true,
        };
        const received: object[] = [];
        first.subscribe('changed', event => {
            assert.notEqual(event.data, input);
            event.data.id = 'b';
            received.push(event.data);
        });
        second.subscribeAll(event => {
            if (event.type === 'changed') {
                received.push(event.data);
            }
        });
        await Promise.all([first.start(), first.start(), second.start()]);
        await first.publish('changed', input);
        await second.publish('count', 4);
        assert.deepEqual(received, [{ id: 'b' }, { id: 'a' }]);
        assert.equal(input.id, 'a');
        assert.deepEqual(failures, []);
    });

    it('allows publish-only processes, grouped listeners and individual unsubscription', async () => {
        const sender = replica();
        const peer = replica();
        const owner = {};
        const log: string[] = [];
        peer.subscribe('changed', event => log.push(event.data.id), owner);
        peer.subscribeAll(event => log.push(event.type), owner);
        const unsubscribe = peer.subscribe('count', event => log.push(event.data.toFixed()));
        await peer.start();
        await sender.publish('changed', { id: 'a' });
        peer.removeAll(owner);
        await sender.publish('changed', { id: 'b' });
        await sender.publish('count', 12);
        unsubscribe();
        unsubscribe();
        await sender.publish('count', 14);
        assert.deepEqual(log, ['a', 'changed', '12']);
    });

    it('removes one nanoevent group across event names without touching other registrations', async () => {
        const events = replica();
        const log: string[] = [];
        const group = Symbol('editor');
        const record = () => log.push('changed');
        events.subscribe('changed', record, group);
        events.subscribe('count', () => log.push('count'), group);
        events.subscribeAll(event => log.push('all:' + event.type), group);
        events.subscribe('changed', record, 0);
        const unsubscribe = events.subscribeAll(event => log.push('ungrouped:' + event.type));
        await events.start();
        events.removeAll(group);
        await events.publish('changed', { id: 'a' });
        events.removeAll(0);
        await events.publish('changed', { id: 'b' });
        events.subscribe('count', () => log.push('reopened'), group);
        unsubscribe();
        await events.publish('count', 1);
        assert.deepEqual(log, ['changed', 'ungrouped:changed', 'ungrouped:changed', 'reopened']);
    });

    it('narrows catalog payloads for both named and whole-stream listeners', async () => {
        const events = replica();
        const log: string[] = [];
        events.subscribe('changed', ({ data }) => log.push(data.id));
        events.subscribeAll(event => {
            if (event.type === 'count') {
                log.push(event.data.toFixed());
            } else {
                log.push(event.data.id);
            }
        });
        // @ts-expect-error A named listener must accept the matching catalog data.
        events.subscribe('changed', (_event: { data: number }) => {});
        // @ts-expect-error Unknown names must also fail at runtime for JavaScript consumers.
        assert.throws(() => events.subscribe('other', () => {}), /Unknown event type/);
        await events.start();
        await events.publish('changed', { id: 'a' });
        await events.publish('count', 4);
        assert.deepEqual(log, ['a', 'a', '4']);
    });

    it('serializes overlapping lifecycle calls and preserves listeners across restarts', async () => {
        const peer = replica();
        const received: number[] = [];
        peer.subscribe('count', event => received.push(event.data));
        await Promise.all([peer.start(), peer.stop(), peer.stop()]);
        await peer.publish('count', 1);
        await Promise.all([peer.start(), peer.stop(), peer.start()]);
        await peer.publish('count', 2);
        await peer.stop();
        await peer.publish('count', 3);
        assert.deepEqual(received, [2]);
    });

    it('never lets a late disconnect from one subscription stop its replacement', async () => {
        const receivers: EventReceiver[] = [];
        const received: number[] = [];
        const peer = replica({
            subscribe(receiver) {
                receivers.push(receiver);
                return transport.subscribe(receiver);
            },
            publish: message => transport.publish(message),
        });
        peer.subscribe('count', event => received.push(event.data));
        await peer.start();
        const restart = Promise.all([peer.stop(), peer.start()]);
        receivers[0].disconnect(new Error('old connection lost'));
        await restart;
        receivers[0].receive('{"type":"count","data":0}');
        await peer.publish('count', 1);
        assert.deepEqual(received, [1]);
        assert.deepEqual(failures, ['Event transport failed']);
        await peer.stop();
    });

    it('rejects a disconnect during setup and releases the subscription before retry', async () => {
        let attempts = 0;
        let releases = 0;
        const peer = replica({
            async subscribe(receiver) {
                if (++attempts === 1) {
                    receiver.disconnect(new Error('lost during setup'));
                }
                return async () => {
                    releases++;
                };
            },
            publish: message => transport.publish(message),
        });
        await assert.rejects(peer.start(), /lost during setup/);
        assert.equal(releases, 1);
        await peer.start();
        await peer.stop();
        assert.equal(releases, 2);
    });

    it('validates incoming envelopes and data before any listener sees them', async () => {
        const peer = replica();
        const received: string[] = [];
        peer.subscribeAll(event => received.push(event.type));
        await peer.start();
        for (const message of ['bad JSON', 'null', '{}', '{"type":"changed"}', '{"type":"count","data":false}',
            '{"type":"__proto__","data":0}', '{"type":"other","data":0}']) {
            await transport.publish(message);
        }
        await transport.publish('{"type":"count","data":0}');
        assert.deepEqual(received, ['count']);
        assert.deepEqual(failures, Array(7).fill('Event message failed'));
    });

    it('rejects invalid publication at the producer in TypeScript and at runtime', async () => {
        const peer = replica();
        // @ts-expect-error The schema for changed requires an object.
        await assert.rejects(peer.publish('changed', 1), /Expected an id/);
        // @ts-expect-error Only names in the catalog are valid.
        await assert.rejects(peer.publish('other', 1), /Unknown event type/);
        assert.deepEqual(failures, []);
    });

    it('isolates synchronous and asynchronous listener failures from publishers and other listeners', async () => {
        const peer = replica();
        const received: number[] = [];
        peer.subscribe('count', () => {
            throw new Error('local failure');
        });
        peer.subscribeAll(async () => {
            throw new Error('async failure');
        });
        peer.subscribe('count', event => received.push(event.data));
        await peer.start();
        await peer.publish('count', 42);
        assert.deepEqual(received, [42]);
        assert.deepEqual(failures, ['Event listener failed', 'Event listener failed']);
    });

    it('can retry a failed subscribe and propagates publication failures', async () => {
        let attempts = 0;
        const peer = replica({
            subscribe(receiver) {
                if (++attempts === 1) {
                    throw new Error('subscribe failed');
                }
                return transport.subscribe(receiver);
            },
            async publish() {
                throw new Error('publish failed');
            },
        });
        await assert.rejects(peer.start(), /subscribe failed/);
        await peer.start();
        assert.equal(attempts, 2);
        await assert.rejects(peer.publish('count', 2), /publish failed/);
    });

});
