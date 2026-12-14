import typescriptEslint from 'typescript-eslint';

import { catchError } from '../main/rules/catch-error.mjs';
import { RuleTester } from './RuleTester.mjs';

const ruleTester = new RuleTester({
    languageOptions: {
        parser: typescriptEslint.parser,
    },
});

ruleTester.run('catch-error', catchError, {
    valid: [
        {
            code: 'try { run(); } catch (error: any) { logger.error("Run failed", { error }); }',
        },
        {
            code: 'try { run(); } catch { fallback(); }',
        },
    ],
    invalid: [
        {
            code: 'try { run(); } catch (error) {}',
            errors: [{ messageId: 'catchError' }],
        },
        {
            code: 'try { run(); } catch (error: unknown) {}',
            errors: [{ messageId: 'catchError' }],
        },
        {
            code: 'try { run(); } catch (err: any) {}',
            errors: [{ messageId: 'catchError' }],
        },
        {
            code: 'try { run(); } catch ({ message }: any) {}',
            errors: [{ messageId: 'catchError' }],
        },
    ],
});
