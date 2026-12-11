import { BaseError } from './BaseError.js';

export class ServerError extends BaseError {

    override status = 500;

    override get defaultMessage() {
        return 'The request cannot be processed';
    }

}
