export class BaseError extends Error {

    override name = this.constructor.name;

    status = 500;

    get defaultMessage() {
        return 'An unknown error has occurred';
    }

    constructor(message?: string) {
        super();
        this.message = message || this.defaultMessage;
    }

}
