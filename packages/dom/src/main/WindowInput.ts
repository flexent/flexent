import { DomEventProxy } from './DomEventProxy.js';

const NO_DRAG_SELECTORS = [
    'button', 'a', 'input', 'textarea', 'select',
    '[role="textbox"]', '[role="button"]', '[nodrag]',
];

type Modifiers = Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>;

type BrowserWindow = Window & typeof globalThis;
const windows = new WeakMap<Window, WindowInput>();

/** One recognizer for native input and semantic gestures in a browser window. */
export class WindowInput {

    readonly state = {
        lastMousePos: { x: this.target.innerWidth * 0.5, y: this.target.innerHeight * 0.5 },
        lmbPressed: false,
        mmbPressed: false,
        rmbPressed: false,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
    };

    dragDistance = 4;

    private observers = new Set<(state: Partial<WindowInput['state']>) => void>();
    private windowEvents = new DomEventProxy(this.target);
    private lastMouseDownPos = this.state.lastMousePos;
    private lastMouseDownTarget: EventTarget | null = null;
    private dragTarget: EventTarget | null = null;
    private inClickVicinity = false;

    private constructor(private target: BrowserWindow) {}

    static create(target: BrowserWindow) {
        let input = windows.get(target);
        if (!input) {
            input = new WindowInput(target);
            windows.set(target, input);
        }
        return input;
    }

    subscribe(observer: (state: Partial<WindowInput['state']>) => void) {
        if (this.observers.size === 0) {
            this.windowEvents.add('mousedown', event => this.onMouseDown(event as MouseEvent));
            this.windowEvents.add('mousemove', event => this.onMouseMove(event as MouseEvent));
            this.windowEvents.add('mouseup', event => this.onMouseUp(event as MouseEvent));
            this.windowEvents.add('keydown', event => this.onKeyDown(event as KeyboardEvent));
            this.windowEvents.add('keyup', event => this.onKeyUp(event as KeyboardEvent));
        }
        this.observers.add(observer);
        observer(this.state);
        return () => {
            this.observers.delete(observer);
            if (this.observers.size === 0) {
                this.windowEvents.removeAll();
                this.lastMouseDownTarget = null;
                this.dragTarget = null;
                this.inClickVicinity = false;
                this.updateState({
                    lmbPressed: false,
                    mmbPressed: false,
                    rmbPressed: false,
                    altKey: false,
                    ctrlKey: false,
                    metaKey: false,
                    shiftKey: false,
                });
            }
        };
    }

    cancelGesture(root: Element) {
        if (this.lastMouseDownTarget instanceof this.target.Node && root.contains(this.lastMouseDownTarget)) {
            this.lastMouseDownTarget = null;
            this.dragTarget = null;
            this.inClickVicinity = false;
        }
    }

    private updateState(change: Partial<WindowInput['state']>) {
        Object.assign(this.state, change);
        for (const observe of this.observers) {
            observe(change);
        }
    }

    private onMouseDown(ev: MouseEvent) {
        this.updateState({
            lastMousePos: { x: ev.pageX, y: ev.pageY },
            lmbPressed: ev.button === 0,
            mmbPressed: ev.button === 1,
            rmbPressed: ev.button === 2,
        });
        if (ev.button !== 0) {
            return;
        }
        this.lastMouseDownPos = { x: ev.pageX, y: ev.pageY };
        this.lastMouseDownTarget = ev.target;
        this.inClickVicinity = true;
    }

    private onMouseMove(ev: MouseEvent) {
        this.updateState({ lastMousePos: { x: ev.pageX, y: ev.pageY } });
        if (!this.state.lmbPressed) {
            return;
        }
        if (this.dragTarget) {
            this.dragTarget.dispatchEvent(this.cloneMouseEvent('uidragmove', ev));
            return;
        }
        if (!this.inClickVicinity || !this.lastMouseDownTarget) {
            return;
        }
        const dx = ev.pageX - this.lastMouseDownPos.x;
        const dy = ev.pageY - this.lastMouseDownPos.y;
        if (Math.hypot(dx, dy) < this.dragDistance) {
            return;
        }
        this.inClickVicinity = false;
        if (this.isDragAllowed(this.lastMouseDownTarget)) {
            this.dragTarget = this.lastMouseDownTarget;
            this.dragTarget.dispatchEvent(this.cloneMouseEvent('uidragstart', ev));
        }
    }

    private onMouseUp(ev: MouseEvent) {
        if (ev.button === 0) {
            const dragTarget = this.dragTarget;
            const inClickVicinity = this.inClickVicinity;
            const lastMouseDownTarget = this.lastMouseDownTarget;
            this.dragTarget = null;
            this.inClickVicinity = false;
            this.lastMouseDownTarget = null;
            if (dragTarget) {
                dragTarget.dispatchEvent(this.cloneMouseEvent('uidragend', ev));
            }
            if (inClickVicinity && lastMouseDownTarget) {
                lastMouseDownTarget.dispatchEvent(this.cloneMouseEvent('uiclick', ev));
                this.dispatchActivate(lastMouseDownTarget, ev);
            }
        }
        this.updateState({
            lastMousePos: { x: ev.pageX, y: ev.pageY },
            lmbPressed: false,
            mmbPressed: false,
            rmbPressed: false,
        });
    }

    private onKeyDown(ev: KeyboardEvent) {
        this.updateModifiers(ev);
        if ((ev.key === 'Enter' || ev.key === ' ') && ev.target) {
            if (ev.target === this.target.document.body && ev.key === ' ') {
                ev.preventDefault();
            }
            this.dispatchActivate(ev.target, ev);
        }
    }

    private onKeyUp(ev: KeyboardEvent) {
        this.updateModifiers(ev);
    }

    private updateModifiers(ev: Modifiers) {
        this.updateState({
            altKey: ev.altKey,
            ctrlKey: ev.ctrlKey,
            metaKey: ev.metaKey,
            shiftKey: ev.shiftKey,
        });
    }

    private dispatchActivate(target: EventTarget, baseEvent: Event) {
        if (!(target instanceof this.target.Element) || target.closest(':disabled')) {
            return;
        }
        target.dispatchEvent(new this.target.CustomEvent('uiactivate', { detail: baseEvent }));
    }

    private isDragAllowed(target: EventTarget) {
        if (!(target instanceof this.target.Element)) {
            return false;
        }
        return !target.closest(NO_DRAG_SELECTORS.join(','));
    }

    private cloneMouseEvent(type: string, ev: MouseEvent) {
        return new this.target.MouseEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: ev.clientX,
            clientY: ev.clientY,
            screenX: ev.screenX,
            screenY: ev.screenY,
            button: ev.button,
            buttons: ev.buttons,
            ctrlKey: ev.ctrlKey,
            shiftKey: ev.shiftKey,
            altKey: ev.altKey,
            metaKey: ev.metaKey,
        });
    }

}
