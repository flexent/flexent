import { BaseError } from './BaseError.js';

export class InvalidStateError extends BaseError {

    override status = 500;

    override get defaultMessage() {
        return 'Invalid state';
    }

}
