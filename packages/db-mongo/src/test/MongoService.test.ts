import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';

import { Config, MapConfig } from 'mesh-config';
import { Mesh } from 'mesh-ioc';

import { MongoService } from '../main/index.js';

describe('MongoService', () => {

    it('releases failed clients, shares startup and uses the configured database', async () => {
        let created = 0;
        let closed = 0;
        class TestMongoService extends MongoService {

            protected override createClient() {
                const client = super.createClient();
                created++;
                mock.method(client, 'connect', async () => {
                    if (created === 1) {
                        throw new Error('Connection failed');
                    }
                    return client;
                });
                mock.method(client, 'close', async () => {
                    closed++;
                });
                return client;
            }

        }

        const mesh = new Mesh();
        mesh.constant(Config, new MapConfig([['MONGO_URL', 'mongodb://localhost/shop']]));
        mesh.service(MongoService, TestMongoService);
        const mongo = mesh.resolve(MongoService);
        assert.throws(() => mongo.db, /not started/);
        await assert.rejects(mongo.start(), /Connection failed/);
        assert.equal(closed, 1);
        await Promise.all([mongo.start(), mongo.start()]);
        assert.equal(created, 2);
        assert.equal(mongo.db.databaseName, 'shop');
        assert.equal(mongo.db.client, mongo.client);
        await mongo.stop();
        await mongo.stop();
        assert.equal(closed, 2);
        assert.throws(() => mongo.client, /not started/);
    });

});
