import { BaseError } from './BaseError.js';

export class RequestSizeExceededError extends BaseError {

    override status = 413;

    override get defaultMessage() {
        return 'The request payload exceeds the limit';
    }

}
