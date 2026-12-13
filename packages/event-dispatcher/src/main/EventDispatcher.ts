import { Logger } from '@flexent/logger';
import { dep } from 'mesh-ioc';
import { Event, EventListener, EventSubscription } from 'nanoevent';

import { EventConnection } from './EventConnection.js';
import { EventConsumer } from './EventConsumer.js';
import { EventProducer } from './EventProducer.js';
import { EventCatalog, EventData, EventName, EventPayload } from './types.js';

/** The application supplies the catalog. The mesh supplies delivery and logging. */
export abstract class EventDispatcher<C extends EventCatalog> {

    abstract readonly catalog: C;

    @dep() private producer!: EventProducer;
    @dep() private consumer!: EventConsumer;
    @dep() private logger!: Logger;

    private readonly connection = new EventConnection();
    private readonly events = new Map<EventName<C>, Event<EventPayload<C>>>();
    private readonly all = new Event<EventPayload<C>>();

    /** A publisher can run without starting a local subscription. */
    async publish<K extends EventName<C>>(type: K, data: EventData<C, K>) {
        const event = this.decode(type, data);
        await this.producer.publish(JSON.stringify(event));
    }

    subscribe<K extends EventName<C>>(
        type: K,
        listener: EventListener<EventPayload<C, K>>,
        group?: any,
    ): EventSubscription {
        this.requireType(type);
        let stream = this.events.get(type);
        if (!stream) {
            stream = new Event<EventPayload<C>>();
            this.events.set(type, stream);
        }
        // Only messages matching this key reach its stream.
        return stream.on(event => this.notify(listener, event as EventPayload<C, K>), group);
    }

    subscribeAll(listener: EventListener<EventPayload<C>>, group?: any): EventSubscription {
        return this.all.on(event => this.notify(listener, event), group);
    }

    removeAll(group: any) {
        this.all.removeAll(group);
        for (const stream of this.events.values()) {
            stream.removeAll(group);
        }
    }

    start() {
        return this.connection.start(this.consumer, {
            receive: message => this.receive(message),
            disconnect: error => this.handleError(error, 'transport'),
        });
    }

    stop() {
        return this.connection.stop();
    }

    protected handleError(error: unknown, source: 'message' | 'listener' | 'transport') {
        this.logger.error('Event ' + source + ' failed', { error });
    }

    private requireType(type: unknown): asserts type is EventName<C> {
        if (typeof type !== 'string' || !Object.hasOwn(this.catalog, type)) {
            throw new Error('Unknown event type');
        }
    }

    private decode(type: unknown, input: unknown): EventPayload<C> {
        this.requireType(type);
        const data = this.catalog[type].decode(input);
        if (data === undefined) {
            throw new Error('Event data must be JSON serializable');
        }
        return {
            type,
            data,
        } as EventPayload<C>;
    }

    private receive(message: string) {
        try {
            const value: unknown = JSON.parse(message);
            if (!value || typeof value !== 'object' || !('type' in value) || !('data' in value)) {
                throw new Error('Expected an event with type and data');
            }
            const event = this.decode(value.type, value.data);
            this.events.get(event.type)?.emit(event);
            this.all.emit(event);
        } catch (error: any) {
            this.handleError(error, 'message');
        }
    }

    private async notify<T>(listener: EventListener<T>, event: T) {
        try {
            await listener(event);
        } catch (error: any) {
            this.handleError(error, 'listener');
        }
    }

}
