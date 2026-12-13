/** Send a serialized event. Publishing does not require a local subscription. */
export abstract class EventProducer {

    abstract publish(message: string): Promise<void>;

}
