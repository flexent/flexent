import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ESLint } from 'eslint';

import { vueConfigs } from '../main/index.mjs';

const lint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: vueConfigs,
});

async function violations(filePath, code) {
    const [result] = await lint.lintText(code, { filePath });
    return result.messages.map(message => message.ruleId);
}

async function expectViolation(filePath, code, rule) {
    const result = await violations(filePath, code);
    assert.ok(result.includes(rule), filePath + ': ' + rule);
}

describe('Vue component conventions', () => {

    it('accepts a JavaScript Options API view with multiline text', async () => {
        const source = `<template>
    <p>
        {{ title }}
    </p>
</template>

<script>
export default {
    inject: ['title'],
};
</script>`;
        assert.deepEqual(await violations('src/main/views/orders/OrdersView.vue', source), []);
        await expectViolation(
            'src/main/components/shared/HeadingText.vue', source, 'vue/no-restricted-component-options',
        );
    });

    it('keeps one attribute on the opening tag and breaks two or more', async () => {
        const filePath = 'src/main/views/orders/OrdersView.vue';
        const single = `<template>
    <Btn class="Foo">
        {{ title }}
    </Btn>
</template>

<script>
export default {};
</script>`;
        const multiple = `<template>
    <Btn class="Foo" size="s">
        {{ title }}
    </Btn>
</template>

<script>
export default {};
</script>`;
        const multiline = `<template>
    <Btn
        class="Foo"
        size="s">
        {{ title }}
    </Btn>
</template>

<script>
export default {};
</script>`;
        assert.deepEqual(await violations(filePath, single), []);
        assert.deepEqual(await violations(filePath, multiline), []);
        await expectViolation(filePath, multiple, 'vue/max-attributes-per-line');
    });

    it('rejects inline text, TypeScript, setup scripts and partials outside pages', async () => {
        const source = '<template><p>Hello</p></template>';
        await expectViolation('src/main/pages/orders.vue', source, 'vue/singleline-html-element-content-newline');
        const pagePartial = await violations('src/main/pages/orders/partials/OrderRow.vue', source);
        assert.equal(pagePartial.includes('no-restricted-syntax'), false);
        await expectViolation('src/main/views/orders/partials/OrderRow.vue', source, 'no-restricted-syntax');
        await expectViolation('src/main/components/orders/partials/OrderRow.vue', source, 'no-restricted-syntax');
        await expectViolation(
            'src/main/pages/orders.vue', '<script lang="ts">export default {};</script>',
            'vue/block-lang',
        );
        await expectViolation(
            'src/main/pages/orders.vue', '<script setup>const title = "orders";</script>',
            'vue/component-api-style',
        );
    });

});
