import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EditSession } from '../main/index.js';

interface AccountDraft {
    name: string;
    roles: string[];
}

class AccountEditor extends EditSession<AccountDraft> {

    writes: { key: string; draft: AccountDraft }[] = [];
    request = Promise.withResolvers<void>();

    protected copyDraft(draft: AccountDraft) {
        return {
            name: draft.name,
            roles: [...draft.roles],
        };
    }

    protected draftsEqual(left: AccountDraft, right: AccountDraft) {
        return left.name === right.name && left.roles.length === right.roles.length &&
            left.roles.every((role, index) => role === right.roles[index]);
    }

    protected override validateDraft(draft: AccountDraft) {
        return draft.name.trim().length > 0;
    }

    protected saveDraft(key: string, draft: AccountDraft) {
        this.writes.push({
            key,
            draft,
        });
        return this.request.promise;
    }

}

class LocaleEditor extends EditSession<string> {

    savedLocale?: string;

    protected override clearAfterApply = false;

    protected copyDraft(locale: string) {
        return locale;
    }

    protected draftsEqual(left: string, right: string) {
        return left === right;
    }

    protected saveDraft(_key: string, locale: string) {
        this.savedLocale = locale;
    }

}

describe('EditSession', () => {

    const account: AccountDraft = {
        name: 'Owner',
        roles: ['viewer'],
    };

    it('isolates nested edits, resumes a closed form and resets or discards on demand', () => {
        const editor = new AccountEditor();
        editor.open('user:7', account);
        assert.equal(editor.dirty, false);
        editor.draft!.roles.push('admin');
        assert.deepEqual(account.roles, ['viewer']);
        assert.equal(editor.dirty, true);
        editor.close();
        assert.equal(editor.active, false);
        editor.open('user:7', account);
        assert.equal(editor.active, true);
        assert.deepEqual(editor.draft!.roles, ['viewer', 'admin']);
        editor.reset('user:7', account);
        assert.equal(editor.dirty, false);
        assert.deepEqual(editor.draft!.roles, ['viewer']);
        editor.draft = account;
        editor.draft.roles.pop();
        assert.deepEqual(account.roles, ['viewer']);
        assert.equal(editor.dirty, true);
        editor.clear();
        assert.equal(editor.key, undefined);
        assert.equal(editor.draft, undefined);
        assert.equal(editor.active, false);
    });

    it('validates, retains a failed edit and closes the form after a successful retry', async () => {
        const editor = new AccountEditor();
        assert.equal(await editor.apply(), false);
        editor.open('new-user', {
            name: '',
            roles: [],
        });
        assert.equal(await editor.apply(), false);
        assert.equal(editor.writes.length, 0);
        editor.draft!.name = 'New user';
        const failed = editor.apply();
        assert.equal(editor.apply(), failed);
        editor.request.reject(new Error('offline'));
        await assert.rejects(failed, /offline/);
        assert.ok(editor.error instanceof Error);
        assert.equal(editor.dirty, true);
        assert.equal(editor.active, true);
        assert.equal(editor.saving, false);
        editor.request = Promise.withResolvers<void>();
        const retry = editor.apply();
        editor.request.resolve();
        assert.equal(await retry, true);
        assert.equal(editor.active, false);
        assert.equal(editor.draft, undefined);
        assert.equal(editor.error, undefined);
        assert.equal(editor.writes.length, 2);
        assert.equal(editor.writes[1].key, 'new-user');
    });

    it('saves the submitted snapshot and preserves edits made during the request', async () => {
        const editor = new AccountEditor();
        editor.open('user:7', account);
        editor.draft!.name = 'First edit';
        const saving = editor.apply();
        editor.draft!.roles.push('admin');
        editor.request.resolve();
        await saving;
        assert.deepEqual(editor.writes[0].draft.roles, ['viewer']);
        assert.equal(editor.active, true);
        assert.equal(editor.dirty, true);
        editor.draft!.roles.pop();
        assert.equal(editor.dirty, false);
    });

    it('keeps new work isolated from a previous save, even when its key is reused', async () => {
        const editor = new AccountEditor();
        editor.open('user:7', account);
        const firstRequest = editor.request;
        const first = editor.apply();
        await Promise.resolve();
        editor.reset('user:7', account);
        editor.draft!.name = 'Replacement';
        editor.request = Promise.withResolvers<void>();
        const second = editor.apply();
        firstRequest.resolve();
        await first;
        assert.equal(editor.saving, true);
        assert.equal(editor.draft!.name, 'Replacement');
        editor.open('user:8', account);
        editor.request.reject(new Error('old failure'));
        await assert.rejects(second, /old failure/);
        assert.equal(editor.key, 'user:8');
        assert.equal(editor.error, undefined);
        assert.equal(editor.saving, false);
    });

    it('supports scalar v-model values and an editor that stays open after applying', async () => {
        const editor = new LocaleEditor();
        editor.open('locale', 'en');
        editor.draft = '';
        assert.equal(editor.dirty, true);
        assert.equal(await editor.apply(), true);
        assert.equal(editor.savedLocale, '');
        assert.equal(editor.dirty, false);
        assert.equal(editor.active, true);
        editor.draft = 'ru';
        assert.equal(editor.dirty, true);
    });

});
