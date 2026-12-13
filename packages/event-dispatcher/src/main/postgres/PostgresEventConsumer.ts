import { Notification } from '@flexent/db-postgres';

import { EventConsumer, EventReceiver } from '../EventConsumer.js';
import { PostgresEvents } from './PostgresEvents.js';

export class PostgresEventConsumer extends PostgresEvents implements EventConsumer {

    async subscribe(receiver: EventReceiver) {
        const channel = this.channel;
        const identifier = '"' + channel.replaceAll('"', '""') + '"';
        const client = await this.pg.pool.connect();
        let broken = false;
        const onNotification = (notice: Notification) => {
            if (notice.channel === channel && notice.payload != null) {
                receiver.receive(notice.payload);
            }
        };
        const onError = (error: Error) => {
            broken = true;
            receiver.disconnect(error);
        };
        const onEnd = () => onError(new Error('PostgreSQL event subscription ended'));
        const release = (discard: boolean) => {
            client.off('notification', onNotification);
            client.off('error', onError);
            client.off('end', onEnd);
            client.release(discard);
        };
        client.on('notification', onNotification);
        client.on('error', onError);
        client.on('end', onEnd);
        try {
            await client.query('LISTEN ' + identifier);
        } catch (error: any) {
            release(true);
            throw error;
        }
        return async () => {
            try {
                if (!broken) {
                    await client.query('UNLISTEN ' + identifier);
                }
            } catch (error: any) {
                release(true);
                throw error;
            }
            release(broken);
        };
    }

}
