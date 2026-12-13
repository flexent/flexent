import { basename } from 'node:path';

import { constant, declaration, isBarrel, moduleStatements, sourcePath } from './module-shape.mjs';

export const protocolPackage = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            layout: 'Protocol sources contain only schema pairs, domain pairs, main/protocol.ts and main/index.ts.',
            schema: 'Export the filename-matched model followed by its Airtight Schema<Model> constant.',
            domain: 'Export the filename-matched domain interface and a literal DomainDef of that interface.',
            envelope: 'Declare method parameters, Promise results and Event payloads as inline objects.',
            protocol: 'Export a domain map interface and its typed ProtocolIndex with matching domain bindings.',
            barrel: 'Keep only sorted re-exports in the protocol barrel.',
        },
    },
    create(context) {
        return {
            Program(program) {
                const path = sourcePath(context.filename);
                const name = basename(path, '.ts');
                const nodes = moduleStatements(program);
                let messageId;
                if (/^main\/schema\/(?:[^/]+\/)?[A-Z]\w*\.ts$/.test(path)) {
                    messageId = checkSchema(nodes, name, program);
                } else if (/^main\/domains\/[A-Z]\w*Domain\.ts$/.test(path)) {
                    messageId = checkDomain(nodes, name, program);
                } else if (path === 'main/protocol.ts') {
                    messageId = checkProtocol(nodes, program);
                } else if (path === 'main/index.ts') {
                    messageId = isProtocolBarrel(program) ? undefined : 'barrel';
                } else {
                    messageId = 'layout';
                }
                if (messageId) {
                    context.report({
                        node: program,
                        messageId,
                    });
                }
            },
        };
    },
};

function isProtocolBarrel(program) {
    const source = /^\.\/(?:protocol|domains\/[A-Z]\w*Domain|schema\/(?:[^/]+\/)?[A-Z]\w*)(?:\.[jt]s)?$/;
    return isBarrel(program) && program.body.every(node => source.test(node.source.value));
}

function importedName(program, module, name) {
    for (const statement of program.body) {
        if (statement.type === 'ImportDeclaration' && statement.source.value === module) {
            const spec = statement.specifiers.find(spec => spec.imported?.name === name);
            if (spec) {
                return spec.local.name;
            }
        }
    }
}

function typeArgument(node, name) {
    if (node?.type !== 'TSTypeReference' || node.typeName.name !== name) {
        return;
    }
    if (node.typeArguments?.params.length === 1) {
        return node.typeArguments.params[0];
    }
}

function typedConstruction(node, ctor, model) {
    return !!ctor && node?.type === 'NewExpression' && node.callee.name === ctor &&
        node.typeArguments?.params[0]?.typeName?.name === model && node.arguments[0]?.type === 'ObjectExpression';
}

function checkSchema(nodes, name, program) {
    const model = declaration(nodes[0]);
    const schema = constant(nodes[1]);
    const primitive = model?.type === 'TSTypeAliasDeclaration' &&
        ['TSStringKeyword', 'TSNumberKeyword'].includes(model.typeAnnotation.type);
    const validModel = primitive || ['TSEnumDeclaration', 'TSInterfaceDeclaration'].includes(model?.type);
    const ctor = importedName(program, 'airtight', 'Schema');
    if (nodes.length !== 2 || !validModel || model.id.name !== name || schema?.id.name !== name + 'Schema' ||
        !typedConstruction(schema.init, ctor, name)) {
        return 'schema';
    }
}

function inlineMember(member, event) {
    if (member.type === 'TSMethodSignature') {
        return member.params.length === 1 && member.params[0].typeAnnotation?.typeAnnotation.type === 'TSTypeLiteral' &&
            typeArgument(member.returnType?.typeAnnotation, 'Promise')?.type === 'TSTypeLiteral';
    }
    return member.type === 'TSPropertySignature' && !!event &&
        typeArgument(member.typeAnnotation?.typeAnnotation, event)?.type === 'TSTypeLiteral';
}

function checkDomain(nodes, name, program) {
    const model = declaration(nodes[0]);
    const def = constant(nodes[1]);
    const type = importedName(program, '@flexent/protocomm', 'DomainDef');
    if (nodes.length !== 2 || model?.type !== 'TSInterfaceDeclaration' || model.id.name !== name ||
        def?.id.name !== name || !type ||
        typeArgument(def.id.typeAnnotation?.typeAnnotation, type)?.typeName?.name !== name ||
        def.init?.type !== 'ObjectExpression' || !hasDomainFields(def.init, model.body.body)) {
        return 'domain';
    }
    const event = importedName(program, 'nanoevent', 'Event');
    if (model.extends.length || !model.body.body.every(member => inlineMember(member, event))) {
        return 'envelope';
    }
}

function objectFields(node) {
    return new Map((node?.properties ?? []).map(prop => [prop.key?.name ?? prop.key?.value, prop.value]));
}

function hasDomainFields(init, members) {
    const fields = objectFields(init);
    const methods = fields.get('methods');
    const events = fields.get('events');
    if (typeof fields.get('name')?.value !== 'string' || fields.size !== 3 ||
        methods?.type !== 'ObjectExpression' || events?.type !== 'ObjectExpression') {
        return false;
    }
    const methodDefs = objectFields(methods);
    const eventDefs = objectFields(events);
    return methodDefs.size + eventDefs.size === members.length && members.every(member => {
        const name = member.key?.name ?? member.key?.value;
        const isMethod = member.type === 'TSMethodSignature';
        const def = objectFields(isMethod ? methodDefs.get(name) : eventDefs.get(name));
        return def.get('params')?.type === 'ObjectExpression' && (!isMethod ||
            (def.get('returns')?.type === 'ObjectExpression' && ['command', 'query'].includes(def.get('type')?.value)));
    });
}

function importedDomains(program) {
    const domains = new Set();
    for (const node of program.body) {
        if (node.type !== 'ImportDeclaration' || node.importKind === 'type') {
            continue;
        }
        const path = node.source.value;
        const shared = /^(?:@[\w.-]+\/)?(?:[\w.-]+-)?proto$/.test(path);
        for (const spec of node.specifiers) {
            const name = spec.imported?.name;
            if (spec.importKind === 'type' || !name || !/^[A-Z]\w*Domain$/.test(name)) {
                continue;
            }
            if (shared || path.replace(/\.[jt]s$/, '') === './domains/' + name) {
                domains.add(spec.local.name);
            }
        }
    }
    return domains;
}

function checkProtocol(nodes, program) {
    const model = declaration(nodes[0]);
    const index = constant(nodes[1]);
    const ctor = importedName(program, '@flexent/protocomm', 'ProtocolIndex');
    if (nodes.length !== 2 || model?.type !== 'TSInterfaceDeclaration' || model.extends.length ||
        !typedConstruction(index?.init, ctor, model.id.name)) {
        return 'protocol';
    }
    const entries = index.init.arguments[0].properties;
    const fields = model.body.body;
    const domains = importedDomains(program);
    const valid = fields.every(field => {
        if (field.type !== 'TSPropertySignature' || field.computed || field.optional) {
            return false;
        }
        const domain = field.typeAnnotation?.typeAnnotation.typeName?.name;
        const key = field.key.name ?? field.key.value;
        return domains.has(domain) && entries.some(prop => (prop.key?.name ?? prop.key?.value) === key &&
            prop.value?.type === 'Identifier' && prop.value.name === domain);
    });
    if (!valid || fields.length !== entries.length) {
        return 'protocol';
    }
}
