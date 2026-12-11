import { BaseError } from './BaseError.js';

export class UniqueConstraintViolationError extends BaseError {

    override status = 409;

    override get defaultMessage() {
        return 'The requested operation results in an unique constraint violation';
    }

}
