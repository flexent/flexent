#!/usr/bin/env node
// Flexent methodology structure check: flags module kinds and directory roles that drifted.
// Usage: node check-structure.mjs [root=.]   Exit code 1 when anything is flagged.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

const SKIP_DIRS = new Set([
    'node_modules',
    'out',
    'dist',
    'build',
    'coverage',
    '.git',
    '.wrangler',
    'generated',
    'test',
    'tests',
]);
const NEUTRAL = new Set(['index', 'types', 'constants', 'errors', 'main', 'entrypoint', 'cli']);
const root = resolve(process.argv[2] ?? '.');
const findings = [];

function walk(dir) {
    const entries = readdirSync(dir, { withFileTypes: true });
    const modules = [];
    if (entries.some(entry => entry.name === 'package.json')) {
        checkPackage(dir, entries);
    }
    for (const entry of entries) {
        if (entry.isDirectory() && !SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
            walk(join(dir, entry.name));
        } else if (entry.isFile() && isSource(entry.name)) {
            modules.push(checkModule(join(dir, entry.name)));
        }
    }
    checkDirectory(dir, modules);
}

function checkPackage(dir, entries) {
    const name = basename(dir);
    const group = basename(dirname(dir));
    if (name === 'proto' || name.endsWith('-proto')) {
        checkProtocolPackage(dir);
        return;
    }
    checkSourceRoots(dir, entries);
    const main = join(dir, 'src', 'main');
    if (name === 'server' || name.endsWith('-service') || (group === 'backend' && name !== 'shared')) {
        checkServerRoot(main);
    }
    if (name === 'frontend' || group === 'frontend') {
        checkFrontend(dir, main);
    }
}

function checkServerRoot(main) {
    if (!statSync(main, { throwIfNoEntry: false })?.isDirectory()) {
        return;
    }
    for (const entry of readdirSync(main, { withFileTypes: true })) {
        if (entry.isFile() && !entry.name.startsWith('.') && !['App.ts', 'PeerScope.ts'].includes(entry.name)) {
            report(join(main, entry.name), 'only App.ts and optional PeerScope.ts belong at the server source root');
        }
    }
}

function checkFrontend(dir, main) {
    if (!statSync(main, { throwIfNoEntry: false })?.isDirectory()) {
        return;
    }
    const pages = join(main, 'pages');
    const views = join(main, 'views');
    const hasPages = statSync(pages, { throwIfNoEntry: false })?.isDirectory();
    const hasViews = statSync(views, { throwIfNoEntry: false })?.isDirectory();
    if (hasPages && hasViews) {
        report(views, 'use views/ for RouterManager routes or pages/ for file-based routes');
    }
    checkPages(dir, pages);
    checkPartials(main);
}

function checkPages(dir, pages) {
    if (!statSync(pages, { throwIfNoEntry: false })?.isDirectory()) {
        return;
    }
    let hasPartials = false;
    for (const entry of readdirSync(pages, { recursive: true, withFileTypes: true })) {
        if (entry.name.startsWith('.')) {
            continue;
        }
        const path = join(entry.parentPath, entry.name);
        if (entry.isDirectory() && entry.name === 'partials') {
            hasPartials = true;
        } else if (entry.isFile() && !insidePartials(pages, path) && !entry.name.endsWith('.vue')) {
            report(path, 'keep only Vue route pages under src/main/pages/; put screen-local files in partials/');
        }
    }
    if (hasPartials && !routeScanExcludesPartials(dir)) {
        report(pages, 'exclude **/partials/** from the file-based route scan');
    }
}

function checkPartials(main) {
    for (const entry of readdirSync(main, { recursive: true, withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name !== 'partials' || entry.name.startsWith('.')) {
            continue;
        }
        const path = join(entry.parentPath, entry.name);
        const relativePath = relative(main, path).replaceAll('\\', '/');
        if (!relativePath.startsWith('pages/') && relativePath !== 'pages') {
            report(path, 'keep partials/ only under src/main/pages/');
        }
    }
}

function insidePartials(pages, path) {
    return relative(pages, path).replaceAll('\\', '/').split('/').includes('partials');
}

function routeScanExcludesPartials(dir) {
    for (const name of ['vite.config.ts', 'vite.config.mjs', 'vite.config.js']) {
        const file = join(dir, name);
        if (existsSync(file) && readFileSync(file, 'utf8').includes('**/partials/**')) {
            return true;
        }
    }
    return false;
}

function checkSourceRoots(dir, entries) {
    for (const entry of entries) {
        if (entry.isDirectory() && entry.name === 'bin') {
            report(join(dir, entry.name), 'move executable entry points to src/bin/');
        }
        if (entry.isDirectory() && (entry.name === 'test' || entry.name === 'tests')) {
            report(join(dir, entry.name), 'move package tests to src/test/');
        }
        if (entry.isFile() && /^(?:(?:App|index|main)\.[cm]?[jt]sx?|.+\.(?:css|vue))$/.test(entry.name)) {
            report(join(dir, entry.name), 'move package sources to src/main/');
        }
    }
    if (!entries.some(entry => entry.name === 'src' && entry.isDirectory())) {
        return;
    }
    const src = join(dir, 'src');
    const nestedBin = join(src, 'main', 'bin');
    if (statSync(nestedBin, { throwIfNoEntry: false })?.isDirectory()) {
        report(nestedBin, 'move executable entry points to src/bin/');
    }
    for (const child of readdirSync(src, { withFileTypes: true })) {
        if (child.isDirectory() && ['main', 'bin', 'test'].includes(child.name)) {
            continue;
        }
        if (!child.name.startsWith('.')) {
            report(join(src, child.name), 'use src/main/ for code, src/bin/ for launchers and src/test/ for tests');
        }
    }
}

function checkProtocolPackage(dir) {
    for (const path of ['src/main/index.ts', 'src/main/protocol.ts']) {
        if (!existsSync(join(dir, path))) {
            report(join(dir, path), 'missing protocol entry point');
        }
    }
    for (const path of ['test', 'tests']) {
        if (existsSync(join(dir, path))) {
            report(join(dir, path), 'test protocol behavior in a consuming package');
        }
    }
    const src = join(dir, 'src');
    if (!existsSync(src)) {
        return;
    }
    const allowed = /^main\/(?:index|protocol|domains\/[A-Z]\w*Domain|schema\/(?:[^/]+\/)?[A-Z]\w*)\.ts$/;
    for (const entry of readdirSync(src, { recursive: true, withFileTypes: true })) {
        const path = join(entry.parentPath, entry.name);
        if (!entry.isDirectory() && !allowed.test(relative(src, path).replaceAll('\\', '/'))) {
            report(path, 'unexpected file in protocol sources');
        }
    }
}

function isSource(name) {
    return name.endsWith('.ts') && !name.endsWith('.d.ts') && !/\.(test|spec|config)\.ts$/.test(name);
}

function checkModule(file) {
    const name = basename(file).split('.')[0];
    const source = readFileSync(file, 'utf8');
    const classes = [...source.matchAll(/^export (?:default )?(?:abstract )?class (\w+)/gm)].map(match => match[1]);
    const functions = [
        ...source.matchAll(/^(?:export )?(?:async )?function\*? (\w+)/gm),
        ...source.matchAll(/^(?:export )?const (\w+)(?::[^=]+)? = (?:async )?(?:function\b|\([^)]*\)[^=]*=>|\w+ =>)/gm),
    ].map(match => match[1]);
    const kind = moduleKind(name, classes, functions);
    if (kind === 'class' && functions.length > 0) {
        report(file, `top-level function${functions.length > 1 ? 's' : ''} in a class module: ${functions.join(', ')}`);
    }
    if (kind === 'class' && classes.length > 0 && !classes.includes(name)) {
        report(file, `module is named ${name} but exports ${classes.join(', ')}`);
    }
    const owned = classes.filter(className => !className.endsWith('Error'));
    if (kind === 'class' && owned.length > 1) {
        report(file, `more than one exported class: ${owned.join(', ')}`);
    }
    if (kind === 'helper' && classes.length > 0) {
        report(file, `class in a helper module: ${classes.join(', ')} (name the file after the class, or move it)`);
    }
    if (kind === 'helper' && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
        report(file, 'helper modules are kebab-case');
    }
    return kind;
}

/** Lowercase modules with neither classes nor functions hold types or constants: they fit anywhere. */
function moduleKind(name, classes, functions) {
    if (NEUTRAL.has(name)) {
        return 'neutral';
    }
    if (/^[A-Z]/.test(name)) {
        return 'class';
    }
    return classes.length + functions.length > 0 ? 'helper' : 'neutral';
}

function checkDirectory(dir, kinds) {
    if (kinds.includes('class') && kinds.includes('helper')) {
        report(dir, 'directory mixes class modules and helper modules: give each role its own directory');
    }
}

function report(path, message) {
    findings.push(`${relative(root, path) || '.'}: ${message}`);
}

walk(root);
for (const finding of findings) {
    console.info(finding);
}
console.info(findings.length ? `\n${findings.length} finding(s)` : 'No structural drift found.');
process.exit(findings.length ? 1 : 0);
