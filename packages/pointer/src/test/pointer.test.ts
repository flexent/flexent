import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { get, set } from '../main/index.js';

describe('object', () => {

    // See https://datatracker.ietf.org/doc/html/rfc6901
    const data = {
        foo: ['bar', 'baz'],
        '': 0,
        'a/b': 1,
        'c%d': 2,
        'e^f': 3,
        'g|h': 4,
        'i\\j': 5,
        'k"l': 6,
        ' ': 7,
        'm~n': 8
    };

    const expectations = {
        '': data,
        '/foo': ['bar', 'baz'],
        '/foo/0': 'bar',
        '/': 0,
        '/a~1b': 1,
        '/c%d': 2,
        '/e^f': 3,
        '/g|h': 4,
        '/i\\j': 5,
        '/k"l': 6,
        '/ ': 7,
        '/m~0n': 8,
    };

    describe('getValue', () => {

        it('passes JSON pointer getter spec', () => {
            for (const [key, expected] of Object.entries(expectations)) {
                const res = get(data, key);
                assert.deepStrictEqual(res, expected);
            }
        });

        it('gets nested values', () => {
            const obj = {
                foo: {
                    bar: ['one', 'two'],
                },
            };
            assert.deepStrictEqual(get(obj, 'foo'), { bar: ['one', 'two'] });
            assert.deepStrictEqual(get(obj, 'foo.bar'), ['one', 'two']);
            assert.deepStrictEqual(get(obj, 'foo.bar.0'), 'one');
            assert.deepStrictEqual(get(obj, 'foo.bar.1'), 'two');
        });

    });

    describe('setValue', () => {

        it('passes JSON pointer setter spec', () => {
            const keys = Object.keys(expectations).slice(1);
            for (const key of keys) {
                const obj = JSON.parse(JSON.stringify(data));
                set(obj, key, 'new');
                const exp = get(obj, key);
                assert.strictEqual(exp, 'new');
            }
        });

        it('does not modify if key is empty', () => {
            const obj = { foo: { bar: [1, 2] } };
            set(obj, '', 'new');
            assert.deepStrictEqual(obj, { foo: { bar: [1, 2] } });
        });

        it('inserts an empty key if key is /', () => {
            const obj = { foo: { bar: [1, 2] } };
            set(obj, '/', 'new');
            assert.deepStrictEqual(obj, { '': 'new', foo: { bar: [1, 2] } });
        });

        it('inserts an array item', () => {
            const obj = { foo: { bar: [1, 2] } };
            set(obj, '/foo/bar/-', 'new');
            assert.deepStrictEqual(obj, { foo: { bar: [1, 2, 'new'] } });
        });

        it('creates an array in the middle', () => {
            const obj = {};
            set(obj, '/foo/-/bar', 'new');
            assert.deepStrictEqual(obj, { foo: [{ bar: 'new' }] });
        });

        it('assigns to existing objects', () => {
            const obj = { foo: { bar: 1 } };
            set(obj, '/foo/baz', 'new');
            assert.deepStrictEqual(obj, { foo: { bar: 1, baz: 'new' } });
        });

        it('creates an array with index', () => {
            const obj = {};
            set(obj, 'foo.items.0.bar', '123');
            assert.deepStrictEqual(obj, { foo: { items: [{ bar: '123' }] } });
        });

        it('treats a quoted pointer as one literal key', () => {
            const obj = {};
            set(obj, '"__proto__.polluted"', 'yes');
            assert.deepStrictEqual(obj, { '__proto__.polluted': 'yes' });
            assert.equal(Object.hasOwn(Object.prototype, 'polluted'), false);
        });

    });

    describe('prototype pollution', () => {

        const pollutedKeys = ['polluted', 'viaPointer', 'bar', 'foo'];

        afterEach(() => {
            for (const key of pollutedKeys) {
                Reflect.deleteProperty(Object.prototype, key);
                Reflect.deleteProperty(Array.prototype, key);
            }
            Reflect.deleteProperty(Object.prototype.toString, 'foo');
            Reflect.deleteProperty(Array.prototype.map, 'foo');
            Reflect.deleteProperty(Array.prototype.push, 'polluted');
        });

        it('rejects forbidden components before writing', () => {
            const pointers = [
                '__proto__.polluted',
                '/__proto__/viaPointer',
                'constructor.prototype.polluted',
                '/constructor/prototype/polluted',
                'foo.__proto__.bar',
                '/foo/constructor/bar',
                '/foo/prototype/bar',
                'prototype.polluted',
                '"__proto__"',
                '"constructor"',
                '"prototype"',
            ];
            for (const pointer of pointers) {
                const obj = { keep: 1 };
                assert.throws(
                    () => set(obj, pointer, { polluted: 'yes' }),
                    /Cannot set forbidden path component/,
                );
                assert.deepStrictEqual(obj, { keep: 1 });
                assert.equal(Object.hasOwn(Object.prototype, 'polluted'), false);
                assert.equal(Object.hasOwn(Object.prototype, 'viaPointer'), false);
                assert.equal(Object.hasOwn(Object.prototype, 'bar'), false);
            }
        });

        it('does not extend a function prototype', () => {
            function Widget() {}
            assert.throws(
                () => set(Widget, 'prototype.polluted', 'yes'),
                /Cannot set forbidden path component "prototype"/,
            );
            assert.equal(Object.hasOwn(Widget.prototype, 'polluted'), false);
        });

        it('creates an own property instead of writing through an inherited object', () => {
            const obj = {};
            set(obj, 'toString.foo', 'yes');
            assert.equal(Object.hasOwn(Object.prototype.toString, 'foo'), false);
            assert.deepStrictEqual(obj, { toString: { foo: 'yes' } });
        });

        it('does not mutate inherited array methods', () => {
            const list = [1];
            set(list, 'map.foo', 'yes');
            assert.equal(Object.hasOwn(Array.prototype.map, 'foo'), false);
            assert.equal(list.length, 1);
            assert.equal(list[0], 1);
            const ownMap = Object.hasOwn(list, 'map') ? Reflect.get(list, 'map') : undefined;
            assert.deepStrictEqual(ownMap, { foo: 'yes' });
        });

        it('rejects an own reference to a shared prototype or function', () => {
            class Box {}
            function Widget() {}
            const targets = [
                { root: Object.prototype },
                { root: Array.prototype },
                { root: Box.prototype },
                { root: Array.prototype.push },
                { root: Widget },
            ];
            for (const obj of targets) {
                const root = obj.root;
                assert.throws(
                    () => set(obj, 'root.polluted', 'yes'),
                    /Cannot set properties on a shared object/,
                );
                assert.equal(obj.root, root);
            }
            assert.equal(Object.hasOwn(Object.prototype, 'polluted'), false);
            assert.equal(Object.hasOwn(Array.prototype, 'polluted'), false);
            assert.equal(Object.hasOwn(Box.prototype, 'polluted'), false);
            assert.equal(Object.hasOwn(Array.prototype.push, 'polluted'), false);
            assert.equal(Object.hasOwn(Widget, 'polluted'), false);
            assert.equal('polluted' in new Box(), false);
        });

        it('rejects a shared object passed as the target', () => {
            function Widget() {}
            assert.throws(
                () => set(Object.prototype, 'polluted', 'yes'),
                /Cannot set properties on a shared object/,
            );
            assert.throws(
                () => set(Widget, 'label', 'yes'),
                /Cannot set properties on a shared object/,
            );
            assert.equal(Object.hasOwn(Object.prototype, 'polluted'), false);
            assert.equal(Object.hasOwn(Widget, 'label'), false);
        });

        it('replaces an own reference without modifying the shared object', () => {
            const obj = { root: Object.prototype };
            set(obj, 'root', { ok: true });
            assert.deepStrictEqual(obj, { root: { ok: true } });
            assert.equal(Object.hasOwn(Object.prototype, 'ok'), false);
        });

        it('updates a class instance and a null-prototype object', () => {
            class Box {
                title = 'old';
            }
            const box = new Box();
            set(box, 'title', 'new');
            set(box, 'meta.label', 'kit');
            assert.equal(box.title, 'new');
            assert.deepStrictEqual(get(box, 'meta'), { label: 'kit' });

            const bag = Object.create(null);
            set(bag, 'a.b', 1);
            assert.equal(bag.a.b, 1);
            assert.equal(Object.getPrototypeOf(bag), null);
        });

    });

});
