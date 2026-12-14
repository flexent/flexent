import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import { Logger } from '@flexent/logger';
import { Config, MapConfig } from 'mesh-config';
import { Mesh } from 'mesh-ioc';

import { PostgresService } from '../main/index.js';

describe('PostgresService', () => {

    let pg: PostgresService;
    let ended: number;
    let fail: string;
    let statements: string[];
    let discarded: boolean[];
    let errors: string[];

    class TestPostgresService extends PostgresService {

        protected override createPool() {
            const pool = super.createPool();
            mock.method(pool, 'query', async (sql: string) => {
                if (sql === fail) {
                    throw new Error('Pool unavailable');
                }
            });
            mock.method(pool, 'end', async () => {
                ended++;
            });
            mock.method(pool, 'connect', async () => ({
                async query(sql: string) {
                    statements.push(sql);
                    if (sql === fail) {
                        throw new Error('Statement failed');
                    }
                },
                release(discard: boolean) {
                    discarded.push(discard);
                },
            }));
            return pool;
        }

    }

    class TestLogger extends Logger {

        override error(message: string) {
            errors.push(message);
        }

    }

    beforeEach(() => {
        ended = 0;
        fail = '';
        statements = [];
        discarded = [];
        errors = [];
        const mesh = new Mesh();
        mesh.constant(Config, new MapConfig([['DATABASE_URL', 'postgres://localhost/shop']]));
        mesh.service(Logger, TestLogger);
        mesh.service(PostgresService, TestPostgresService);
        pg = mesh.resolve(PostgresService);
    });

    afterEach(async () => pg.stop());

    it('closes failed pools, retries and shares the healthy pool until shutdown', async () => {
        fail = 'SELECT 1';
        await assert.rejects(pg.start(), /Pool unavailable/);
        assert.equal(ended, 1);
        fail = '';
        await Promise.all([pg.start(), pg.start()]);
        const pool = pg.pool;
        pool.emit('error', new Error('Lost idle client'));
        assert.equal(errors.length, 1);
        await pg.stop();
        await pg.stop();
        assert.equal(ended, 2);
        assert.throws(() => pg.pool, /not started/);
        await pg.start();
        assert.notEqual(pg.pool, pool);
    });

    it('commits on the borrowed client and returns the result', async () => {
        await pg.start();
        const result = await pg.runTransaction(async client => {
            await client.query('SELECT 42');
            return 42;
        });
        assert.equal(result, 42);
        assert.deepEqual(statements, ['BEGIN', 'SELECT 42', 'COMMIT']);
        assert.deepEqual(discarded, [false]);
    });

    for (const rollbackFails of [false, true]) {
        it(rollbackFails ? 'discards a failed rollback' : 'rolls back before release', async () => {
            fail = rollbackFails ? 'ROLLBACK' : '';
            await pg.start();
            const failure = new Error('Work failed');
            await assert.rejects(pg.runTransaction(async () => {
                throw failure;
            }), failure);
            assert.deepEqual(statements, ['BEGIN', 'ROLLBACK']);
            assert.deepEqual(discarded, [rollbackFails]);
            assert.equal(errors.length, rollbackFails ? 1 : 0);
        });
    }

});
