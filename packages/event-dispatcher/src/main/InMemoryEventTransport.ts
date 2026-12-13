import { Event } from 'nanoevent';

import { EventReceiver } from './EventConsumer.js';
import { EventTransport } from './EventTransport.js';

/** Share this instance between dispatchers to simulate replicas in one process. */
export class InMemoryEventTransport extends EventTransport {

    private readonly messages = new Event<string>();

    async publish(message: string) {
        this.messages.emit(message);
    }

    async subscribe(receiver: EventReceiver) {
        const unsubscribe = this.messages.on(message => receiver.receive(message));
        return async () => unsubscribe();
    }

}
