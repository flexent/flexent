import { BaseError } from './BaseError.js';

export class AuthenticationRequiredError extends BaseError {

    override status = 401;

    override get defaultMessage() {
        return 'Authentication is required';
    }

}
