interface DraftSelection<Draft> {
    key: string;
    baseline: Draft;
    draft: Draft;
}

/** Owns one editable draft from opening a form through discard or successful submission. */
export abstract class EditSession<Draft extends {}> {

    active = false;
    error?: unknown;

    protected clearAfterApply = true;

    private selection?: DraftSelection<Draft>;
    private pending?: Promise<boolean>;

    get key(): string | undefined {
        return this.selection?.key;
    }

    get draft(): Draft | undefined {
        return this.selection?.draft;
    }

    set draft(value: Draft) {
        if (!this.selection) {
            throw new Error('Open the edit session before replacing its draft');
        }
        this.selection.draft = this.copyDraft(value);
    }

    get dirty(): boolean {
        return !!this.selection && !this.draftsEqual(this.selection.draft, this.selection.baseline);
    }

    get saving(): boolean {
        return this.pending !== undefined;
    }

    /** Resume work on the same key or initialize a draft for a new target. */
    open(key: string, initial: Draft) {
        if (this.key !== key) {
            this.reset(key, initial);
        }
        this.active = true;
    }

    /** Start a fresh edit, including when reopening the same target. */
    reset(key: string, initial: Draft) {
        this.selection = {
            key,
            baseline: this.copyDraft(initial),
            draft: this.copyDraft(initial),
        };
        this.pending = undefined;
        this.error = undefined;
        this.active = true;
    }

    close() {
        this.active = false;
    }

    clear() {
        this.selection = undefined;
        this.pending = undefined;
        this.error = undefined;
        this.active = false;
    }

    isValid(): boolean {
        return !!this.selection && this.validateDraft(this.selection.draft);
    }

    apply(): Promise<boolean> {
        if (this.pending) {
            return this.pending;
        }
        const selection = this.selection;
        if (!selection || !this.validateDraft(selection.draft)) {
            return Promise.resolve(false);
        }
        const submitted = this.copyDraft(selection.draft);
        this.error = undefined;
        this.pending = this.submitDraft(selection, submitted);
        return this.pending;
    }

    /** Return an independent copy of every editable field. Scalars can be returned directly. */
    protected abstract copyDraft(draft: Draft): Draft;
    protected abstract draftsEqual(left: Draft, right: Draft): boolean;
    protected abstract saveDraft(key: string, submitted: Draft): Promise<void> | void;

    protected validateDraft(_draft: Draft): boolean {
        return true;
    }

    private async submitDraft(selection: DraftSelection<Draft>, submitted: Draft): Promise<boolean> {
        try {
            await Promise.resolve().then(() => this.saveDraft(selection.key, submitted));
            if (this.selection === selection) {
                selection.baseline = submitted;
                if (this.clearAfterApply && !this.dirty) {
                    this.clear();
                }
            }
            return true;
        } catch (error: any) {
            if (this.selection === selection) {
                this.error = error;
            }
            throw error;
        } finally {
            if (this.selection === selection) {
                this.pending = undefined;
            }
        }
    }

}
