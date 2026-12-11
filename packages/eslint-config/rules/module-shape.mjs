/** Ignore imports when checking the declarations owned by a role-specific module. */
export function moduleStatements(program) {
    return program.body.filter(node => node.type !== 'ImportDeclaration');
}

export function declaration(node) {
    return node?.type === 'ExportNamedDeclaration' ? node.declaration : undefined;
}

export function constant(node) {
    const variable = declaration(node);
    if (variable?.kind === 'const' && variable.declarations.length === 1) {
        return variable.declarations[0];
    }
}

export function isReexport(node) {
    return node.type === 'ExportAllDeclaration' || (node.type === 'ExportNamedDeclaration' && !!node.source);
}

export function isBarrel(program) {
    return program.body.length > 0 && program.body.every(node => isReexport(node));
}

export function onlyClass(program, name) {
    const exports = moduleStatements(program);
    const cls = declaration(exports[0]);
    if (exports.length === 1 && cls?.type === 'ClassDeclaration' && cls.id?.name === name) {
        return cls;
    }
}

export function sourcePath(filename) {
    return filename.replaceAll('\\', '/').split('/src/').pop();
}
