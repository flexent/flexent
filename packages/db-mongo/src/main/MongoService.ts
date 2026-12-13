import { config } from 'mesh-config';
import { MongoClient } from 'mongodb';

export class MongoService {

    @config() private MONGO_URL!: string;

    private current?: MongoClient;
    private startup?: Promise<void>;

    get client() {
        if (!this.current) {
            throw new Error('MongoService is not started');
        }
        return this.current;
    }

    get db() {
        return this.client.db();
    }

    protected createClient() {
        return new MongoClient(this.MONGO_URL, { ignoreUndefined: true });
    }

    start() {
        return this.startup ??= this.connect().catch(error => {
            this.startup = undefined;
            throw error;
        });
    }

    async stop() {
        await this.startup;
        const client = this.current;
        this.current = undefined;
        this.startup = undefined;
        await client?.close();
    }

    private async connect() {
        const client = this.createClient();
        try {
            await client.connect();
            this.current = client;
        } catch (error: any) {
            await client.close();
            throw error;
        }
    }

}
