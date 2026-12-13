import { sourcePath } from './module-shape.mjs';

export const sourceLayout = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            source: 'Use src/main/ for implementation, src/bin/ for executable entry points and src/test/ for tests.',
            bin: 'Move the executable entry point to src/bin/.',
            test: 'Move this test to src/test/.',
        },
    },
    create(context) {
        const path = sourcePath(context.filename);
        return {
            Program(node) {
                if (path.startsWith('test/')) {
                    return;
                }
                if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(path)) {
                    context.report({
                        node,
                        messageId: 'test',
                    });
                } else if (path.startsWith('main/bin/')) {
                    context.report({
                        node,
                        messageId: 'bin',
                    });
                } else if (!path.startsWith('main/') && !path.startsWith('bin/')) {
                    context.report({
                        node,
                        messageId: 'source',
                    });
                }
            },
        };
    },
};
