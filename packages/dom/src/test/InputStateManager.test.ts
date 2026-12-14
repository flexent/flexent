import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { describe, it } from 'node:test';

import { InputStateManager } from '../main/InputStateManager.js';

describe('InputStateManager', () => {

    it('can be constructed on the server and later share one window subscription', () => {
        const input = new InputStateManager();
        input.dragDistance = 11;
        input.mount();
        assert.equal(input.dragDistance, 11);
        const view = Object.assign(new EventTarget(), { innerWidth: 800, innerHeight: 600 });
        const target = view as unknown as Window & typeof globalThis;
        const second = new InputStateManager(target);
        input.mount(target);
        second.mount();
        input.mount(target);
        assert.equal(getEventListeners(view, 'mousedown').length, 1);
        assert.equal(second.dragDistance, 11);
        assert.deepEqual(input.lastMousePos, { x: 400, y: 300 });
        view.dispatchEvent(Object.assign(new Event('mousemove'), { pageX: 9, pageY: 3 }));
        assert.deepEqual(second.lastMousePos, { x: 9, y: 3 });
        input.unmount();
        assert.equal(getEventListeners(view, 'mousedown').length, 1);
        second.unmount();
        assert.equal(getEventListeners(view, 'mousedown').length, 0);
    });

});
