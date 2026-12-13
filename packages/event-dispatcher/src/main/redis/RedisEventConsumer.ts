import { RedisService } from '@flexent/db-redis';
import { config } from 'mesh-config';
import { dep } from 'mesh-ioc';

import { EventConsumer, EventReceiver } from '../EventConsumer.js';

export class RedisEventConsumer extends EventConsumer {

    @dep() private redis!: RedisService;
    @config() private EVENTS_CHANNEL!: string;

    async subscribe(receiver: EventReceiver) {
        const channel = this.EVENTS_CHANNEL;
        const client = this.redis.createClient();
        const onMessage = (topic: string, message: string) => {
            if (topic === channel) {
                receiver.receive(message);
            }
        };
        const onEnd = () => receiver.disconnect(new Error('Redis event subscription ended'));
        const close = async () => {
            client.off('message', onMessage);
            client.off('end', onEnd);
            client.disconnect();
        };
        try {
            await client.connect();
            client.on('message', onMessage);
            client.on('end', onEnd);
            await client.subscribe(channel);
            return close;
        } catch (error: any) {
            await close();
            throw error;
        }
    }

}
