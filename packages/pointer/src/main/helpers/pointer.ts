export function get(data: any, pointer: string): unknown {
    const path = parsePath(pointer);
    return deepGet(data, path);
}

function deepGet(data: any, path: string[]): unknown {
    let value = data;
    let wasWildcard = false;
    for (const comp of path) {
        if (value == null) {
            break;
        }
        if (Array.isArray(value)) {
            const idx = Number(comp);
            if (comp === '*') {
                wasWildcard = true;
            } else if (!isNaN(idx) && !wasWildcard) {
                value = value[idx];
                wasWildcard = false;
            } else {
                value = value.map(_ => deepGet(_, [comp]));
                wasWildcard = false;
            }
        } else {
            value = value[comp];
            wasWildcard = false;
        }
    }
    return value;
}

export function set(data: any, pointer: string, value: unknown) {
    const path = parsePath(pointer);
    rejectForbiddenPath(path);
    deepApply(data, path, value);
}

/**
 * Parses a string into components. If it starts with `/`,
 * then treats it as a RFC6901-compliant JSON pointer, otherwise
 * treats it as dot-delimited path.
 */
export function parsePath(pointer: string): string[] {
    if (pointer.startsWith('"') && pointer.endsWith('"')) {
        return [
            pointer.substring(1, pointer.length - 1),
        ];
    }
    if (pointer.startsWith('/')) {
        return pointer.split('/').slice(1).map(_ => escapeJsonPointer(_));
    }
    return pointer.split('.').filter(Boolean);
}

function escapeJsonPointer(str: string) {
    return str.replace(/~1/g, '/').replace(/~0/g, '~');
}

const FORBIDDEN_PATH_COMPONENTS = new Set([
    '__proto__',
    'constructor',
    'prototype',
]);

/**
 * `__proto__` writes through the prototype setter, and `prototype` is an own
 * property of every function. Reject the whole path before any assignment.
 * Other keys are covered by walking own properties only and by refusing to
 * write onto a function or a prototype object.
 */
function rejectForbiddenPath(path: string[]) {
    for (const comp of path) {
        if (FORBIDDEN_PATH_COMPONENTS.has(comp)) {
            throw new Error(`Cannot set forbidden path component "${comp}"`);
        }
    }
}

function rejectSharedTarget(data: unknown) {
    if (typeof data === 'function' || isPrototypeObject(data)) {
        throw new Error('Cannot set properties on a shared object');
    }
}

function isPrototypeObject(data: unknown): boolean {
    if (data == null || typeof data !== 'object') {
        return false;
    }
    const ctor = data.constructor;
    return typeof ctor === 'function' && ctor.prototype === data;
}

function deepApply(data: Record<string, any>, path: string[], value: any): void {
    if (!path.length) {
        return;
    }
    rejectSharedTarget(data);
    const [comp, ...rest] = path;
    const isArray = Array.isArray(data);
    // Inherited properties are shared. Follow own properties only so a path such
    // as `toString.foo` creates a nested value instead of mutating the prototype.
    const current = Object.hasOwn(data, comp) ? data[comp] : undefined;
    const val = path.length === 1 ?
        value :
        current ?? (isArrayComp(rest[0]) ? [] : {});
    if (isArray && comp === '-') {
        data.push(val);
    } else {
        data[comp] = val;
    }
    deepApply(val, rest, value);
}

function isArrayComp(comp: string) {
    return !isNaN(Number(comp)) || comp === '-';
}
