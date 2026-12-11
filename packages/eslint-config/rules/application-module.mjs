import { sourcePath } from './module-shape.mjs';

const MANIPULATORS = new Set([
    'Awaited', 'Exclude', 'Extract', 'InstanceType', 'NonNullable', 'Omit', 'Parameters', 'Partial',
    'Pick', 'Readonly', 'Record', 'Required', 'ReturnType', 'ConstructorParameters',
]);

export const applicationModule = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            type: 'Use concrete fields or enums. Keep type manipulation in specialized libraries.',
            name: 'Give the method a complete action name such as setTitle or getFilePath.',
            helper: 'Use a private method on the owner, or a subject-named module in helpers.',
        },
    },
    create(context) {
        const path = sourcePath(context.filename);
        const reportType = node => context.report({
            node,
            messageId: 'type',
        });
        return {
            'TSUnionType, TSIntersectionType, TSConditionalType, TSMappedType, TSIndexedAccessType': reportType,
            'TSTypeOperator[operator="keyof"]': reportType,
            TSTypeReference(node) {
                if (MANIPULATORS.has(node.typeName.name)) {
                    reportType(node);
                }
            },
            'MethodDefinition, TSMethodSignature'(node) {
                if (/^with[A-Z]|(?:For|Of|With|From|By|To|At)$/.test(node.key.name)) {
                    context.report({
                        node: node.key,
                        messageId: 'name',
                    });
                }
            },
            Program(program) {
                if (/^(?:main\/)?helpers\//.test(path)) {
                    return;
                }
                for (const statement of program.body) {
                    const node = statement.declaration ?? statement;
                    if (node.type === 'FunctionDeclaration' || node.declarations?.some(decl =>
                        ['ArrowFunctionExpression', 'FunctionExpression'].includes(decl.init?.type))) {
                        context.report({
                            node,
                            messageId: 'helper',
                        });
                    }
                }
            },
        };
    },
};
