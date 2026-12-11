import { BaseError } from './BaseError.js';

export class AccessDeniedError extends BaseError {

    override status = 403;

    override get defaultMessage() {
        return 'Access denied';
    }

}
