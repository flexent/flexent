import { RedisService } from '@flexent/db-redis';
import { config } from 'mesh-config';
import { dep } from 'mesh-ioc';

import { EventProducer } from '../EventProducer.js';

export class RedisEventProducer extends EventProducer {

    @dep() private redis!: RedisService;
    @config() private EVENTS_CHANNEL!: string;

    async publish(message: string) {
        await this.redis.client.publish(this.EVENTS_CHANNEL, message);
    }

}
