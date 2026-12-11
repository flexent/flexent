/* global describe, it */
import assert from 'node:assert/strict';

import { ESLint } from 'eslint';

import { sharedConfigs } from '../index.mjs';

const lint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: sharedConfigs,
    ruleFilter: ({ ruleId }) => ruleId.startsWith('flexent/'),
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

    it('recognizes the four protocol modules including primitive and enum schemas', async () => {
        for (const [file, code] of [
            ['schema/stock/Item.ts', schema],
            ['schema/Item.ts', itemSchema('type Item = string;', '{ type: \'string\' }')],
            ['schema/Item.ts', itemSchema('enum Item { ONE = "one" }',
                '{ type: \'string\', enum: Object.values(Item) }')],
            ['domains/ItemDomain.ts', domain],
            ['protocol.ts', protocol],
            ['index.ts', 'export * from \'./protocol.js\';'],
        ]) {
            assert.deepEqual(await findings('packages/api-proto/src/main/' + file, code), []);
        }
    });

    it('rejects misplaced files, extra declarations, named envelopes and incomplete definitions', async () => {
        for (const [file, code, id] of [
            ['test/contract.test.ts', '', 'layout'],
            ['main/helpers/format.ts', '', 'layout'],
            ['main/schema/Item.ts', schema + '\nexport type Extra = number;', 'schema'],
            ['main/schema/Item.ts', schema.replaceAll('ItemSchema', 'OtherSchema'), 'schema'],
            ['main/schema/Item.ts', schema.replace('from \'airtight\'', 'from \'other\''), 'schema'],
            ['main/domains/ItemDomain.ts', domain.replace('req: { id: string }', 'req: Request'), 'envelope'],
            ['main/domains/ItemDomain.ts', domain.replace('Event<{ item: Item }>', 'Event<Updated>'), 'envelope'],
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
        await expectViolation(base + 'domains/helper.ts', cls, 'flexent/peer-domain/module');
    });

    it('allows nullable values and string choices in application contracts', async () => {
        const path = 'frontend/site/src/managers/SelectionManager.ts';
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
        await expectViolation('frontend/site/src/routes.ts', routes, 'flexent/application-module/helper');
        assert.deepEqual(await findings('frontend/site/src/helpers/routes.ts', 'export const buildRoutes = () => [];'),
            []);
    });

});
