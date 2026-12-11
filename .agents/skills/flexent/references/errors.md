## Application errors

- Export shared application failures from a dedicated errors workspace. In a single-package app use `src/main/errors/`.
- Put one named exported `FooError` class in `FooError.ts`. Import its base class directly and re-export the new class through the sorted `index.ts`.
- Extend the closest existing `@flexent/errors` class. Use an existing class directly when the application only needs its standard failure.
- Inherit the constructor and class-derived `name`. Override the default message for a distinct failure and the status only when its semantics differ.
- Keep mapping, predicates, factories and unrelated declarations out of error modules. Test error behavior through the operation that throws it.

```ts
import { ConflictError } from '@flexent/errors';

export class OrderClosedError extends ConflictError {

    override get defaultMessage() {
        return 'The order is already closed';
    }

}
```
