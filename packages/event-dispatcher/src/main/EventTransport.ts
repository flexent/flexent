import { EventConsumer, EventReceiver } from './EventConsumer.js';
import { EventProducer } from './EventProducer.js';

/** One service can implement both roles, for example an in-process event bus. */
export abstract class EventTransport extends EventProducer implements EventConsumer {

    abstract subscribe(receiver: EventReceiver): Promise<() => Promise<void>>;

}
