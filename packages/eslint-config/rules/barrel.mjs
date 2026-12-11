import { isBarrel } from './module-shape.mjs';

export const barrel = {
    meta: {
        type: 'problem',
        schema: [],
        messages: { declarations: 'Move declarations and setup out of index.ts. Keep only sorted re-exports.' },
    },
    create(context) {
        return {
            Program(node) {
                if (!isBarrel(node)) {
                    context.report({
                        node,
                        messageId: 'declarations',
                    });
                }
            },
        };
    },
};
