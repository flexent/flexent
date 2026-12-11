import { WindowInput } from './WindowInput.js';

type BrowserWindow = Window & typeof globalThis;

/** Tracks one window's input. Mounted subscribers share its native listeners and gesture stream. */
export class InputStateManager {

    lastMousePos = { x: 0, y: 0 };
    lmbPressed = false;
    mmbPressed = false;
    rmbPressed = false;
    altKey = false;
    ctrlKey = false;
    metaKey = false;
    shiftKey = false;

    private unsubscribe?: () => void;
    private pendingDragDistance?: number;

    constructor(private target: BrowserWindow | undefined = globalThis.window) {
        if (target) {
            Object.assign(this, WindowInput.create(target).state);
        }
    }

    get ctrlOrMetaKey() {
        return this.ctrlKey || this.metaKey;
    }

    /** Minimum pointer movement (px) before a press becomes a drag in this window. */
    get dragDistance() {
        return this.target ? WindowInput.create(this.target).dragDistance : this.pendingDragDistance ?? 4;
    }

    set dragDistance(distance: number) {
        if (this.target) {
            WindowInput.create(this.target).dragDistance = distance;
        } else {
            this.pendingDragDistance = distance;
        }
    }

    mount(target = this.target ?? globalThis.window) {
        if (!target || (this.unsubscribe && target === this.target)) {
            return;
        }
        this.unmount();
        this.target = target;
        const input = WindowInput.create(target);
        if (this.pendingDragDistance !== undefined) {
            input.dragDistance = this.pendingDragDistance;
            this.pendingDragDistance = undefined;
        }
        this.unsubscribe = input.subscribe(change => Object.assign(this, change));
    }

    unmount() {
        this.unsubscribe?.();
        this.unsubscribe = undefined;
    }

    /** Release the gesture that began inside a region being removed. */
    cancelGesture(root: Element) {
        if (this.target) {
            WindowInput.create(this.target).cancelGesture(root);
        }
    }

}
