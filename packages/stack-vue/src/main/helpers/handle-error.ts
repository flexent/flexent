import { Mesh, MESH_REF } from 'mesh-ioc';

import { NotificationManager } from '../NotificationManager.js';

export interface HandleErrorOptions<Message = string> {
    message: Message;
    mapError?: (error: unknown) => Message | undefined;
    consume?: boolean;
}

type AsyncMethod<Result> = (...args: any[]) => Promise<Result>;
type AsyncDecorator<Result> = (
    target: object, key: string | symbol, descriptor: TypedPropertyDescriptor<AsyncMethod<Result>>,
) => void;

type ResultDecorator = <Result>(
    target: object, key: string | symbol, descriptor: TypedPropertyDescriptor<AsyncMethod<Result>>,
) => void;

/** Report a failed async action. Only a terminal action returning Promise<void> can consume the rejection. */
export function handleError<Message>(options: HandleErrorOptions<Message> & { consume?: false }): ResultDecorator;
export function handleError<Message>(options: HandleErrorOptions<Message>): AsyncDecorator<void>;
export function handleError<Message>(options: HandleErrorOptions<Message>) {
    return (_target: object, _key: string | symbol, descriptor: PropertyDescriptor) => {
        const action = descriptor.value;
        descriptor.value = async function (this: { [MESH_REF]: Mesh }, ...args: unknown[]) {
            try {
                return await action.apply(this, args);
            } catch (error: any) {
                const sink: NotificationManager<Message> = this[MESH_REF].resolve(NotificationManager);
                const message = options.mapError?.(error) ?? options.message;
                sink.addError(message);
                if (!options.consume) {
                    throw error;
                }
            }
        };
    };
}
