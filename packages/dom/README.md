# @flexent/dom

`InputStateManager` tracks pointer position, mouse buttons and keyboard modifiers. Managers mounted in the same window share one set of native listeners, one `dragDistance` threshold and one stream of DOM events (`uiclick`, `uiactivate` and `uidragstart/move/end`). The last subscriber releases the listeners.

```ts
import { InputStateManager } from '@flexent/dom';

const input = new InputStateManager();
input.mount(element.ownerDocument.defaultView ?? window);
// On teardown
input.unmount();
```

Construction is safe during server rendering. `DomEventProxy` groups a target's event listeners for cleanup with `removeAll()`.
