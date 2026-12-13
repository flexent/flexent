import { Redis } from 'ioredis';
import { config } from 'mesh-config';

export class RedisService {

    @config() private REDIS_URL!: string;

    private current?: Redis;
    private startup?: Promise<void>;

    get client() {
        if (!this.current) {
            throw new Error('RedisService is not started');
        }
        return this.current;
    }

    /** The caller owns this dedicated connection, including connect and disconnect. */
    createClient() {
        return new Redis(this.REDIS_URL, { lazyConnect: true });
    }

    start() {
        return this.startup ??= this.connect().catch(error => {
            this.startup = undefined;
            throw error;
        });
    }

    async stop() {
        await this.startup;
        this.current?.disconnect();
        this.current = undefined;
        this.startup = undefined;
    }

    private async connect() {
        const client = this.createClient();
        try {
            await client.connect();
            this.current = client;
        } catch (error: any) {
            client.disconnect();
            throw error;
        }
    }

}
