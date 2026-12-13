/** A catalog entry decodes untrusted data into one event's payload. */
export interface EventSchema<T> {
    decode(value: unknown): T;
}

export type EventCatalog = Record<string, EventSchema<unknown>>;
export type EventName<C> = keyof C & string;
export type EventData<C, K extends EventName<C>> = C[K] extends EventSchema<infer T> ? T : never;

/** Keep type and data correlated when a subscriber handles several event names. */
export type EventPayload<C, K extends EventName<C> = EventName<C>> = {
    [Name in K]: { type: Name; data: EventData<C, Name> };
}[K];
