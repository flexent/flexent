import { basename } from 'node:path';

import { declaration, onlyClass, sourcePath } from './module-shape.mjs';

export const peerDomain = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            module: 'Place one exported FooDomainImpl class implementing FooDomain in domains/FooDomainImpl.ts.',
            root: 'Keep only App.ts and optional PeerScope.ts directly under server src/main.',
            binding: 'Register domain implementations in PeerScope, HttpScope or WsScope.',
        },
    },
    create(context) {
        const path = sourcePath(context.filename);
        const name = basename(path, '.ts');
        return {
            Program(node) {
                if (/^main\/[^/]+$/.test(path) && !['main/App.ts', 'main/PeerScope.ts'].includes(path)) {
                    context.report({
                        node,
                        messageId: 'root',
                    });
                }
                const implementation = node.body.some(statement => {
                    const cls = declaration(statement) ?? statement;
                    return cls.type === 'ClassDeclaration' && cls.id?.name.endsWith('DomainImpl');
                });
                if (!implementation && !path.startsWith('main/domains/')) {
                    return;
                }
                const cls = onlyClass(node, name);
                if (/^main\/domains\/[A-Z]\w*DomainImpl\.ts$/.test(path) &&
                    cls?.implements?.some(contract => contract.expression.name === name.slice(0, -4))) {
                    return;
                }
                context.report({
                    node,
                    messageId: 'module',
                });
            },
            CallExpression(node) {
                if (node.callee.property?.name !== 'service' ||
                    !node.arguments.some(arg => arg.name?.endsWith('DomainImpl'))) {
                    return;
                }
                if (['main/PeerScope.ts', 'main/http/HttpScope.ts', 'main/ws/WsScope.ts'].includes(path) &&
                    node.callee.object.type === 'ThisExpression') {
                    return;
                }
                context.report({
                    node,
                    messageId: 'binding',
                });
            },
        };
    },
};
