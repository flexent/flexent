import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';

import { Config, MapConfig } from 'mesh-config';
import { Mesh } from 'mesh-ioc';

import { RedisService } from '../main/index.js';

describe('RedisService', () => {

    it('keeps command and caller-owned connections separate across failure and restart', async () => {
        let created = 0;
        let disconnected = 0;
        class TestRedisService extends RedisService {

            override createClient() {
                const client = super.createClient();
                created++;
                mock.method(client, 'connect', async () => {
                    if (created === 1) {
                        throw new Error('Connection failed');
                    }
                });
                mock.method(client, 'disconnect', () => {
                    disconnected++;
                });
                return client;
            }

        }

        const mesh = new Mesh();
        mesh.constant(Config, new MapConfig([['REDIS_URL', 'redis://localhost:6381/3']]));
        mesh.service(RedisService, TestRedisService);
        const redis = mesh.resolve(RedisService);
        await assert.rejects(redis.start(), /Connection failed/);
        assert.equal(disconnected, 1);
        await Promise.all([redis.start(), redis.start()]);
        assert.equal(created, 2);
        const commands = redis.client;
        const blocking = redis.createClient();
        assert.notEqual(commands, blocking);
        assert.equal(blocking.options.port, 6381);
        assert.equal(Number(blocking.options.db), 3);
        assert.equal(blocking.status, 'wait');
        await redis.stop();
        await redis.stop();
        assert.equal(disconnected, 2);
        assert.throws(() => redis.client, /not started/);
        blocking.disconnect();
        await redis.start();
        assert.notEqual(redis.client, commands);
        await redis.stop();
        assert.equal(disconnected, 4);
    });

});
