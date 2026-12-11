import { BaseError } from './BaseError.js';

export class RateLimitExceededError extends BaseError {

    override status = 429;

    override get defaultMessage() {
        return 'Rate Limit Exceeded';
    }

}
