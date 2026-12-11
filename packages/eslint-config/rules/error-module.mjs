import { basename } from 'node:path';

import { isBarrel, onlyClass } from './module-shape.mjs';

export const errorModule = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            base: 'Inherit the name and constructor from the base error.',
            layout: 'Export one matching FooError subclass per file, with re-exports only in index.ts.',
        },
    },
    create(context) {
        return {
            Program(node) {
                const file = basename(context.filename);
                const name = basename(file, '.ts');
                if (file === 'index.ts' && isBarrel(node) && node.body.every(entry =>
                    /^\.\/[A-Z]\w*Error(?:\.[jt]s)?$/.test(entry.source.value))) {
                    return;
                }
                const cls = onlyClass(node, name);
                if (/^[A-Z]\w*Error\.ts$/.test(file) && /Error$/.test(cls?.superClass?.name ?? '')) {
                    const base = name === 'BaseError' && cls.superClass.name === 'Error';
                    for (const member of cls.body.body) {
                        if (!base && (member.kind === 'constructor' || member.key?.name === 'name')) {
                            context.report({
                                node: member,
                                messageId: 'base',
                            });
                        }
                    }
                    return;
                }
                context.report({
                    node,
                    messageId: 'layout',
                });
            },
        };
    },
};
