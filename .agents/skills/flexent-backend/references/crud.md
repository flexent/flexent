## Protocomm CRUD

Use [inline domain envelopes](../../flexent/references/protocol.md) for requests, results and events. Put the reusable data inside
named fields. In this example `Article` is the entity and `ArticleInfo` leaves the article body out of
lists, searches and frequent updates. Use the full entity everywhere if a smaller representation has no benefit.

- Choose `listEntities` for a simple selection or `queryEntities` for filtering and pagination. Both are
  shown here to illustrate the alternatives. Implement only the operations the application needs.
- Put criteria in `EntityFilterSpec` and pagination alongside `filters`. When several operations share
  the whole query, define `EntityQuerySpec` with `filters`, `limit?` and `offset?` and accept `{ query: EntityQuerySpec }`.
- Put initial values in `EntityCreateSpec` and editable fields in `EntityUpdateSpec`. Keep the target `id`
  and scope identifiers such as `orgId` and `clientId` outside `spec`.
- Create usually returns `{ entity: Entity }` or `{ id: string }`. Update and delete usually return `{}`.
  A query can include `count` when the caller needs the total before pagination.

### `src/main/domains/ArticleDomain.ts`

Keep the interface and Protocomm definition in the same file. Put every envelope field on its own line
in both, even a single field, so the envelope can grow without reformatting existing fields. Keep empty
envelopes as `{}`. The imported schema pairs follow below.

```ts
import { DomainDef } from '@flexent/protocomm';
import { Event } from 'nanoevent';

import { Article, ArticleSchema } from '../schema/Article.js';
import { ArticleCreateSpec, ArticleCreateSpecSchema } from '../schema/ArticleCreateSpec.js';
import { ArticleFilterSpec, ArticleFilterSpecSchema } from '../schema/ArticleFilterSpec.js';
import { ArticleInfo, ArticleInfoSchema } from '../schema/ArticleInfo.js';
import { ArticleUpdateSpec, ArticleUpdateSpecSchema } from '../schema/ArticleUpdateSpec.js';

export interface ArticleDomain {

    getArticle(req: {
        orgId: string;
        id: string;
    }): Promise<{
        article: Article;
    }>;

    listArticles(req: {
        orgId: string;
    }): Promise<{
        articles: ArticleInfo[];
    }>;

    queryArticles(req: {
        orgId: string;
        filters: ArticleFilterSpec;
        limit?: number;
        offset?: number;
    }): Promise<{
        articles: ArticleInfo[];
        count: number;
    }>;

    createArticle(req: {
        orgId: string;
        spec: ArticleCreateSpec;
    }): Promise<{
        article: Article;
    }>;

    updateArticle(req: {
        orgId: string;
        id: string;
        spec: ArticleUpdateSpec;
    }): Promise<{}>;

    deleteArticle(req: {
        orgId: string;
        id: string;
    }): Promise<{}>;

    articleUpdated: Event<{
        article: ArticleInfo;
    }>;
}

export const ArticleDomain: DomainDef<ArticleDomain> = {
    name: 'Article',
    methods: {
        getArticle: {
            type: 'query',
            params: {
                orgId: { type: 'string' },
                id: { type: 'string' },
            },
            returns: {
                article: ArticleSchema.schema
            },
        },
        listArticles: {
            type: 'query',
            params: {
                orgId: { type: 'string' }
            },
            returns: {
                articles: {
                    type: 'array',
                    items: ArticleInfoSchema.schema,
                },
            },
        },
        queryArticles: {
            type: 'query',
            params: {
                orgId: { type: 'string' },
                filters: ArticleFilterSpecSchema.schema,
                limit: {
                    type: 'integer',
                    minimum: 1,
                    optional: true,
                },
                offset: {
                    type: 'integer',
                    minimum: 0,
                    optional: true,
                },
            },
            returns: {
                articles: {
                    type: 'array',
                    items: ArticleInfoSchema.schema,
                },
                count: { type: 'integer' },
            },
        },
        createArticle: {
            type: 'command',
            params: {
                orgId: { type: 'string' },
                spec: ArticleCreateSpecSchema.schema,
            },
            returns: {
                article: ArticleSchema.schema
            },
        },
        updateArticle: {
            type: 'command',
            params: {
                orgId: { type: 'string' },
                id: { type: 'string' },
                spec: ArticleUpdateSpecSchema.schema,
            },
            returns: {},
        },
        deleteArticle: {
            type: 'command',
            params: {
                orgId: { type: 'string' },
                id: { type: 'string' },
            },
            returns: {},
        },
    },
    events: {
        articleUpdated: {
            params: {
                article: ArticleInfoSchema.schema
            },
        },
    },
};
```

## Entity and summary

List every field explicitly in each interface and each schema. Adding a field to `Article` leaves
`ArticleInfo` and every consumer of the summary unchanged.

### `src/main/schema/Article.ts`

```ts
import { Schema } from 'airtight';

export interface Article {
    id: string;
    title: string;
    body: string | null;
}

export const ArticleSchema = new Schema<Article>({
    type: 'object',
    properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        body: {
            type: 'string',
            nullable: true,
        },
    },
});
```

### `src/main/schema/ArticleInfo.ts`

```ts
import { Schema } from 'airtight';

export interface ArticleInfo {
    id: string;
    title: string;
}

export const ArticleInfoSchema = new Schema<ArticleInfo>({
    type: 'object',
    properties: {
        id: { type: 'string' },
        title: { type: 'string' },
    },
});
```

## Specifications

### `src/main/schema/ArticleFilterSpec.ts`

```ts
import { Schema } from 'airtight';

export interface ArticleFilterSpec {
    title?: string;
}

export const ArticleFilterSpecSchema = new Schema<ArticleFilterSpec>({
    type: 'object',
    properties: {
        title: {
            type: 'string',
            optional: true,
        },
    },
});
```

### `src/main/schema/ArticleCreateSpec.ts`

```ts
import { Schema } from 'airtight';

export interface ArticleCreateSpec {
    title: string;
    body?: string;
}

export const ArticleCreateSpecSchema = new Schema<ArticleCreateSpec>({
    type: 'object',
    properties: {
        title: { type: 'string' },
        body: {
            type: 'string',
            optional: true,
        },
    },
});
```

### `src/main/schema/ArticleUpdateSpec.ts`

Update fields are usually optional and nullable. Omission or `undefined` leaves a field unchanged.
Explicit `null` unsets a field or stores null. Allow it only for fields that can be cleared.
Here the title is required on the entity, so an update may omit it but cannot clear it.

```ts
import { Schema } from 'airtight';

export interface ArticleUpdateSpec {
    title?: string;
    body?: string | null;
}

export const ArticleUpdateSpecSchema = new Schema<ArticleUpdateSpec>({
    type: 'object',
    properties: {
        title: {
            type: 'string',
            optional: true,
        },
        body: {
            type: 'string',
            optional: true,
            nullable: true,
        },
    },
});
```

Leave defaults off update fields. Apply a change when `spec.body !== undefined` so an empty string
replaces the body, `null` clears it and omission preserves it.
