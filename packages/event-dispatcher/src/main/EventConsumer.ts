export interface EventReceiver {
    receive(message: string): void;
    disconnect(error: Error): void;
}

/** Each subscription returns its own cleanup function. */
export abstract class EventConsumer {

    abstract subscribe(receiver: EventReceiver): Promise<() => Promise<void>>;

}
