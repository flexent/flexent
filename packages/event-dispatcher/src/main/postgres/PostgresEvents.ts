import { PostgresService } from '@flexent/db-postgres';
import { config } from 'mesh-config';
import { dep } from 'mesh-ioc';

export abstract class PostgresEvents {

    @dep() protected pg!: PostgresService;
    @config() private EVENTS_CHANNEL!: string;

    protected get channel() {
        const channel = this.EVENTS_CHANNEL;
        if (!channel || channel.includes('\0') || Buffer.byteLength(channel) > 63) {
            throw new Error('PostgreSQL event channel must be 1–63 bytes without NUL');
        }
        return channel;
    }

}
