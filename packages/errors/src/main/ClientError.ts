import { BaseError } from './BaseError.js';

export class ClientError extends BaseError {

    override status = 400;

    override get defaultMessage() {
        return 'Client error';
    }

}
