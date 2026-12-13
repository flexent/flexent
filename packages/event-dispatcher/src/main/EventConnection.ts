import { EventConsumer, EventReceiver } from './EventConsumer.js';

interface Subscription extends EventReceiver {
    close?(): Promise<void>;
    failure?: Error;
}

/** Serializes lifecycle changes. Only the current receiver can close its subscription. */
export class EventConnection {

    private transition = Promise.resolve();
    private subscription?: Subscription;

    start(consumer: EventConsumer, target: EventReceiver) {
        return this.enqueue(() => this.open(consumer, target));
    }

    stop() {
        return this.enqueue(() => this.close(this.subscription));
    }

    private async open(consumer: EventConsumer, target: EventReceiver) {
        if (this.subscription) {
            return;
        }
        const subscription: Subscription = {
            receive: message => {
                if (this.subscription === subscription && !subscription.failure) {
                    target.receive(message);
                }
            },
            disconnect: error => this.disconnect(subscription, target, error),
        };
        this.subscription = subscription;
        try {
            subscription.close = await consumer.subscribe(subscription);
        } catch (error: any) {
            this.subscription = undefined;
            throw error;
        }
        if (subscription.failure) {
            await this.close(subscription);
            throw subscription.failure;
        }
    }

    private disconnect(subscription: Subscription, target: EventReceiver, error: Error) {
        if (subscription !== this.subscription || subscription.failure) {
            return;
        }
        subscription.failure = error;
        // A failure during setup rejects start() directly.
        if (subscription.close) {
            this.enqueue(() => this.close(subscription)).catch(failure => target.disconnect(failure));
            target.disconnect(error);
        }
    }

    private async close(subscription?: Subscription) {
        if (subscription && subscription === this.subscription) {
            this.subscription = undefined;
            await subscription.close?.();
        }
    }

    private enqueue(operation: () => Promise<void>) {
        const result = this.transition.then(operation);
        this.transition = result.catch(() => {});
        return result;
    }

}
