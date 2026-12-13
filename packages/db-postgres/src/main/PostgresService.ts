import { Logger } from '@flexent/logger';
import { config } from 'mesh-config';
import { dep } from 'mesh-ioc';
import { Pool, PoolClient } from 'pg';

export class PostgresService {

    @config() private DATABASE_URL!: string;
    @dep() private logger!: Logger;

    private current?: Pool;
    private startup?: Promise<void>;

    get pool() {
        if (!this.current) {
            throw new Error('PostgresService is not started');
        }
        return this.current;
    }

    protected createPool() {
        return new Pool({ connectionString: this.DATABASE_URL });
    }

    start() {
        return this.startup ??= this.connect().catch(error => {
            this.startup = undefined;
            throw error;
        });
    }

    async stop() {
        await this.startup;
        const pool = this.current;
        this.current = undefined;
        this.startup = undefined;
        await pool?.end();
    }

    async runTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
        const client = await this.pool.connect();
        let discard = true;
        try {
            await client.query('BEGIN');
            const result = await work(client);
            await client.query('COMMIT');
            discard = false;
            return result;
        } catch (error: any) {
            try {
                await client.query('ROLLBACK');
                discard = false;
            } catch (error: any) {
                this.logger.error('Failed to roll back PostgreSQL transaction', { error });
            }
            throw error;
        } finally {
            client.release(discard);
        }
    }

    private async connect() {
        const pool = this.createPool();
        pool.on('error', error => this.logger.error('Idle PostgreSQL connection failed', { error }));
        try {
            await pool.query('SELECT 1');
            this.current = pool;
        } catch (error: any) {
            await pool.end();
            throw error;
        }
    }

}
