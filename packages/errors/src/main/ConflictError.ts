import { BaseError } from './BaseError.js';

export class ConflictError extends BaseError {

    override status = 409;

    override get defaultMessage() {
        return 'The requested operation results in a conflict';
    }

}
