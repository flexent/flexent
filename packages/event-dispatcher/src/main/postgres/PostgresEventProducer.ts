import { EventProducer } from '../EventProducer.js';
import { PostgresEvents } from './PostgresEvents.js';

export class PostgresEventProducer extends PostgresEvents implements EventProducer {

    async publish(message: string) {
        await this.pg.pool.query('SELECT pg_notify($1, $2)', [this.channel, message]);
    }

}
