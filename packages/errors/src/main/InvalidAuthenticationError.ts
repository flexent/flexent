import { BaseError } from './BaseError.js';

export class InvalidAuthenticationError extends BaseError {

    override status = 401;

    override get defaultMessage() {
        return 'Invalid authentication';
    }

}
