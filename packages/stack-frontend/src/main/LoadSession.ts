export interface LoadSessionOptions<Value, Params> {
    fetch: (params: Params) => Promise<Value>;
    key: (params: Params) => string;
}

/** Owns the selected value and the pending request for one view or controller. */
export class LoadSession<Value, Params = void> {

    value?: Value;
    ready = false;
    loading = false;
    error?: unknown;

    private selection?: { key: string; params: Params };
    private pending?: Promise<void>;
    private revision = 0;

    constructor(private readonly options: LoadSessionOptions<Value, Params>) {}

    load(params: Params): Promise<void> {
        return this.selectValue(params, false);
    }

    refresh(params: Params): Promise<void> {
        return this.selectValue(params, true);
    }

    reload(): Promise<void> {
        return this.selection ? this.refresh(this.selection.params) : Promise.resolve();
    }

    clear() {
        this.revision++;
        this.selection = undefined;
        this.pending = undefined;
        this.value = undefined;
        this.ready = false;
        this.loading = false;
        this.error = undefined;
    }

    private selectValue(params: Params, refresh: boolean): Promise<void> {
        const key = this.options.key(params);
        if (this.selection?.key === key && this.ready && !refresh && !this.pending) {
            return Promise.resolve();
        }
        if (this.selection?.key !== key) {
            this.clear();
        }
        this.selection = {
            key,
            params,
        };
        if (!this.pending) {
            this.loading = true;
            this.error = undefined;
            this.pending = this.fetchValue(params, ++this.revision);
        }
        return this.pending;
    }

    private async fetchValue(params: Params, revision: number) {
        try {
            const value = await Promise.resolve().then(() => this.options.fetch(params));
            if (revision === this.revision) {
                this.value = value;
                this.ready = true;
            }
        } catch (error: any) {
            if (revision === this.revision) {
                this.error = error;
                throw error;
            }
        } finally {
            if (revision === this.revision) {
                this.pending = undefined;
                this.loading = false;
            }
        }
    }

}
