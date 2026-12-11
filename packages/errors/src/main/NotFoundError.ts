import { BaseError } from './BaseError.js';

export class NotFoundError extends BaseError {

    override status = 404;

    override get defaultMessage() {
        return 'Resource not found';
    }

}
