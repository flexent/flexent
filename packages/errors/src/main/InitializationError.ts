import { BaseError } from './BaseError.js';

export class InitializationError extends BaseError {

    override status = 500;

    override get defaultMessage() {
        return 'Initialization error';
    }

}
