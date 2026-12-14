import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ESLint } from 'eslint';

import { sharedConfigs } from '../main/index.mjs';

const lint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: sharedConfigs,
    ruleFilter: ({ ruleId }) => ruleId.startsWith('flexent/'),
});

const formatDomain = new ESLint({
    overrideConfigFile: true,
    overrideConfig: sharedConfigs,
    ruleFilter: ({ ruleId }) => ruleId === 'flexent/protocol-package',
    fix: true,
});

async function findings(filePath, code) {
    const [result] = await lint.lintText(code, { filePath });
    return result.messages.map(message => message.ruleId + '/' + message.messageId);
}

async function expectViolation(filePath, code, rule) {
    const result = await findings(filePath, code);
    assert.ok(result.includes(rule), filePath + ': ' + rule);
}

function itemSchema(model, fields) {
    return `import { Schema } from 'airtight';
export ${model}
export const ItemSchema = new Schema<Item>(${fields});`;
}

const schema = itemSchema(
    'interface Item { id: string }',
    '{ type: \'object\', properties: { id: { type: \'string\' } } }',
);

const domain = `import { DomainDef } from '@flexent/protocomm';
import { Event } from 'nanoevent';
export interface ItemDomain {
    getItem(req: { id: string }): Promise<{ item: Item }>;
    updated: Event<{ item: Item }>;
}
export const ItemDomain: DomainDef<ItemDomain> = {
    name: 'Item',
    methods: { getItem: { type: 'query', params: { id: { type: 'string' } }, returns: { item: ItemSchema.schema } } },
    events: { updated: { params: { item: ItemSchema.schema } } },
};`;

const protocol = `import { ProtocolIndex } from '@flexent/protocomm';
import { ItemDomain } from './domains/ItemDomain.js';
export interface ApiProtocol { Item: ItemDomain }
export const apiProtocol = new ProtocolIndex<ApiProtocol>({ Item: ItemDomain });`;

describe('workspace package conventions', () => {

    it('keeps implementation, executable entry points and tests in separate source roots', async () => {
        const packages = ['packages/frontend', 'frontend/admin', 'frontend/shared', 'backend/api', 'packages/geometry'];
        for (const dir of packages) {
            assert.deepEqual(await findings(dir + '/src/main/App.ts', ''), []);
            assert.deepEqual(await findings(dir + '/src/bin/run.ts', ''), []);
            assert.deepEqual(await findings(dir + '/src/bin/launch.mjs', ''), []);
            assert.deepEqual(await findings(dir + '/src/test/App.test.ts', ''), []);
            await expectViolation(dir + '/src/App.ts', '', 'flexent/source-layout/source');
            await expectViolation(dir + '/src/managers/Orders.ts', '', 'flexent/source-layout/source');
            await expectViolation(dir + '/src/main/App.test.ts', '', 'flexent/source-layout/test');
            await expectViolation(dir + '/src/bin/run.spec.ts', '', 'flexent/source-layout/test');
            await expectViolation(dir + '/src/main/bin/run.ts', '', 'flexent/source-layout/bin');
        }
    });

    it('recognizes the four protocol modules including primitive and enum schemas', async () => {
        for (const [file, code] of [
            ['schema/stock/Item.ts', schema],
            ['schema/Item.ts', itemSchema('type Item = string;', '{ type: \'string\' }')],
            ['schema/Item.ts', itemSchema('enum Item { ONE = "one" }',
                '{ type: \'string\', enum: Object.values(Item) }')],
            ['protocol.ts', protocol],
            ['index.ts', 'export * from \'./protocol.js\';'],
        ]) {
            assert.deepEqual(await findings('packages/api-proto/src/main/' + file, code), []);
        }
    });

    it('allows a domain owned by another protocol through its public export', async () => {
        const path = 'packages/api-proto/src/main/protocol.ts';
        const shared = protocol.replace('./domains/ItemDomain.js', '@shop/store-proto');
        assert.deepEqual(await findings(path, shared), []);
        for (const code of [
            shared.replace('store-proto', 'store-service'),
            shared.replace('store-proto', 'store-proto/src/main/domains/ItemDomain.js'),
            shared.replace('import { ItemDomain }', 'import type { ItemDomain }'),
            shared.replaceAll('ItemDomain', 'ItemSchema'),
            shared.replace('({ Item: ItemDomain })', '({ Item: OtherDomain })'),
        ]) {
            await expectViolation(path, code, 'flexent/protocol-package/protocol');
        }
    });

    it('composes inline domain envelopes from named models and specs', async () => {
        const path = 'packages/api-proto/src/main/domains/ItemDomain.ts';
        const code = `import { DomainDef } from '@flexent/protocomm';
import { Event } from 'nanoevent';
import { ItemInfo, ItemInfoSchema } from '../schema/ItemInfo.js';
import { ItemUpdateSpec, ItemUpdateSpecSchema } from '../schema/ItemUpdateSpec.js';
export interface ItemDomain {
    updateItem(req: { id: string; spec: ItemUpdateSpec }): Promise<{}>;
    itemUpdated: Event<{ item: ItemInfo }>;
}
export const ItemDomain: DomainDef<ItemDomain> = {
    name: 'Item',
    methods: {
        updateItem: {
            type: 'command',
            params: { id: { type: 'string' }, spec: ItemUpdateSpecSchema.schema },
            returns: {},
        },
    },
    events: { itemUpdated: { params: { item: ItemInfoSchema.schema } } },
};`;
        const [fixed] = await formatDomain.lintText(code, { filePath: path });
        assert.deepEqual(fixed.messages, []);
        assert.deepEqual(await findings(path, fixed.output), []);
        for (const [envelope, name] of [
            ['{ id: string; spec: ItemUpdateSpec }', 'UpdateItemRequest'],
            ['{}', 'UpdateItemResponse'],
            ['{ item: ItemInfo }', 'ItemUpdatedEvent'],
        ]) {
            const named = `import { ${name} as Payload, ${name}Schema } from '@shop/proto';\n`;
            const source = named + code.replace(envelope, 'Payload');
            await expectViolation(path, source, 'flexent/protocol-package/envelope');
        }
    });

    it('breaks nonempty envelopes on both sides of domain methods and events', async () => {
        const filePath = 'packages/api-proto/src/main/domains/ItemDomain.ts';
        const code = domain.replace('req: { id: string }', 'req: { id: string; /* scope */ orgId: string }');
        const errors = await findings(filePath, code);
        assert.deepEqual(errors, Array(6).fill('flexent/protocol-package/envelopeLines'));
        const [fixed] = await formatDomain.lintText(code, { filePath });
        assert.deepEqual(fixed.messages, []);
        assert.ok(fixed.output.includes('id: string; /* scope */\n        orgId: string'));
        assert.ok(fixed.output.includes('id: { type: \'string\' }'));
        assert.deepEqual(await findings(filePath, fixed.output), []);
        const joined = fixed.output.replace('*/\n        orgId', '*/ orgId');
        assert.deepEqual(await findings(filePath, joined), ['flexent/protocol-package/envelopeLines']);
        const empty = domain.replaceAll('{ item: Item }', '{}').replaceAll('{ item: ItemSchema.schema }', '{}')
            .replace('{ id: string }', '{}').replace('{ id: { type: \'string\' } }', '{}');
        assert.deepEqual(await findings(filePath, empty), []);
    });

    it('requires explicit model fields and inline domain field maps', async () => {
        const path = 'packages/api-proto/src/main/';
        for (const code of [
            schema.replace('interface Item', 'interface Item extends ItemInfo'),
            schema.replace('new Schema<Item>({', 'new Schema<Item>({ ...baseSchema,'),
            schema.replace('properties: {', 'properties: { ...baseFields,'),
        ]) {
            await expectViolation(path + 'schema/Item.ts', code, 'flexent/protocol-package/fields');
        }
        for (const code of [
            domain.replace('params: { id:', 'params: { ...scope, id:'),
            domain.replace('returns: { item: ItemSchema.schema }', 'returns: itemFields'),
            domain.replace('updated: { params: {', 'updated: { params: { ...eventFields,'),
        ]) {
            await expectViolation(path + 'domains/ItemDomain.ts', code, 'flexent/protocol-package/domain');
        }
    });

    it('rejects misplaced files, extra declarations, unpaired types and incomplete definitions', async () => {
        for (const [file, code, id] of [
            ['test/contract.test.ts', '', 'layout'],
            ['bin/run.ts', '', 'layout'],
            ['main/helpers/format.ts', '', 'layout'],
            ['main/schema/Item.ts', schema + '\nexport type Extra = number;', 'schema'],
            ['main/schema/Item.ts', schema.replaceAll('ItemSchema', 'OtherSchema'), 'schema'],
            ['main/schema/Item.ts', schema.replace('from \'airtight\'', 'from \'other\''), 'schema'],
            ['main/domains/ItemDomain.ts', domain.replace('req: { id: string }', 'req: Request'), 'envelope'],
            ['main/domains/ItemDomain.ts', domain.replace('Promise<{ item: Item }>', 'Promise<Response>'), 'envelope'],
            ['main/domains/ItemDomain.ts', domain.replace('Event<{ item: Item }>', 'Event<Updated>'), 'envelope'],
            ['main/domains/ItemDomain.ts', domain.replace('updated: { params:', 'updated: { fields:'), 'domain'],
            ['main/domains/ItemDomain.ts', domain.replace('returns:', 'result:'), 'domain'],
            ['main/protocol.ts', protocol.replace('({ Item: ItemDomain })', '({ Item: OtherDomain })'), 'protocol'],
            ['main/protocol.ts', protocol.replace('Item: ItemDomain }', '[key: string]: ItemDomain }'), 'protocol'],
            ['main/index.ts', 'export * from \'unrelated\';', 'barrel'],
            ['main/index.ts', 'export const flag = true;', 'barrel'],
        ]) {
            await expectViolation('proto/src/' + file, code, 'flexent/protocol-package/' + id);
        }
    });

    it('checks error packages and single-app errors without treating error tests as definitions', async () => {
        const sample = 'export class ClosedError extends ConflictError {}';
        for (const dir of ['packages/errors/src/main', 'packages/server/src/main/errors']) {
            assert.deepEqual(await findings(dir + '/ClosedError.ts', sample), []);
            await expectViolation(dir + '/ClosedError.ts', sample.replace('{}', '{ name = "Closed"; }'),
                'flexent/error-module/base');
            await expectViolation(dir + '/OtherError.ts', sample, 'flexent/error-module/layout');
            await expectViolation(
                dir + '/ClosedError.ts', sample + '\nconst other = 1;',
                'flexent/error-module/layout',
            );
        }
        assert.deepEqual(await findings('packages/errors/src/test/errors.test.ts', ''), []);
    });

    it('checks the domain module and peer registration independently', async () => {
        const cls = 'export class ItemDomainImpl implements ItemDomain {}';
        const scope = 'this.service(ItemDomainImpl);';
        const base = 'backend/api/src/main/';
        assert.deepEqual(await findings(base + 'domains/ItemDomainImpl.ts', cls), []);
        assert.deepEqual(await findings(base + 'http/HttpScope.ts', scope), []);
        await expectViolation(base + 'services/ItemDomainImpl.ts', cls, 'flexent/peer-domain/module');
        await expectViolation(base + 'App.ts', scope, 'flexent/peer-domain/binding');
        await expectViolation(base + 'Other.ts', '', 'flexent/peer-domain/root');
        await expectViolation('packages/api-service/src/main/install.mjs', '', 'flexent/peer-domain/root');
        assert.deepEqual(await findings('backend/shared/src/main/index.ts', 'export * from "./auth.js";'), []);
        await expectViolation(base + 'domains/helper.ts', cls, 'flexent/peer-domain/module');
    });

    it('allows nullable values and string choices in application contracts', async () => {
        const path = 'frontend/site/src/main/managers/SelectionManager.ts';
        for (const type of [
            'Item | null', 'undefined | Item', 'Item | null | undefined',
            '\'new\' | \'open\'', '\'new\' | (\'open\' | \'closed\') | null', 'null | undefined',
        ]) {
            assert.deepEqual(await findings(path, `type Selection = ${type};`), [], type);
        }
        for (const type of [
            'Item | Other', '(Item | Other) | null', '\'open\' | number | undefined',
            '1 | 2', 'Pick<Item, "id"> | null', 'Array<Item | Other> | null',
        ]) {
            assert.deepEqual(await findings(path, `type Selection = ${type};`), ['flexent/application-module/type'], type);
        }
    });

    it('keeps strict application rules out of specialized libraries', async () => {
        const sample = 'export class Item { withTitle() {} pathFor() {} }\ntype Title = Pick<Item, "pathFor">;';
        assert.deepEqual(await findings('packages/geometry/src/main/Item.ts', sample), []);
        assert.deepEqual(await findings('packages/server/src/main/services/Item.ts', sample), [
            'flexent/application-module/name',
            'flexent/application-module/name',
            'flexent/application-module/type',
        ]);
        const routes = 'export const buildRoutes = () => [];';
        await expectViolation('frontend/site/src/main/routes.ts', routes, 'flexent/application-module/helper');
        assert.deepEqual(await findings('frontend/site/src/main/helpers/routes.ts', routes), []);
    });

});
