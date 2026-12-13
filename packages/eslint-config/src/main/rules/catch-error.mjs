/**
 * Thrown errors from the Flexent methodology.
 * The binding name lets callers pass the original thrown value to the logger as `{ error }`.
 */
export const catchError = {
    meta: {
        type: 'suggestion',
        docs: {
            description: 'Bind caught errors as `catch (error: any)` (Flexent methodology errors).',
        },
        schema: [],
        messages: {
            catchError: 'Use `catch (error: any)`, or `catch {}` when the thrown value is unused.',
        },
    },
    create(context) {
        return {
            CatchClause(node) {
                const param = node.param;
                if (param == null || isErrorAny(param)) {
                    return;
                }
                context.report({
                    node: param,
                    messageId: 'catchError',
                });
            },
        };
    },
};

function isErrorAny(param) {
    return param.type === 'Identifier' &&
        param.name === 'error' &&
        param.typeAnnotation?.typeAnnotation.type === 'TSAnyKeyword';
}
