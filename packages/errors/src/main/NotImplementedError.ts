import { BaseError } from './BaseError.js';

export class NotImplementedError extends BaseError {

    override status = 500;

    override get defaultMessage() {
        return 'Not implemented';
    }

}
