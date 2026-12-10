# Rules

## State

- For an entity with a persisted representation, use `X.decode(raw)` to read
  it and `x.toData()` to serialize it. Add `X.create(…)` when callers need
  to construct a new entity from defaults.
- Decode external fields with the schema. Report invalid input with an error
  that identifies the problem. Keep derived state, caches and runtime library
  instances out of persisted data.
- Prefer `field?: T` for an omitted value. Preserve explicit nulls when the
  wire or storage format assigns them meaning.
- Migrate an older format in an idempotent step before decoding it. Retire the
  migration only when all supported inputs use the newer format.

## Application contracts

Declare the fields of each domain model, request and response in a named
interface and describe them in a literal schema. A short `interface … extends`
can express a genuine specialization. Keep the complete shape easy to read.

Composing unions, intersections and inferred types can force readers and coding
agents to trace many declarations to answer “which fields are required here?”
Deep compositions can also slow type checking and obscure the field responsible
for a compiler error. Flexent excludes these constructions from application
contracts, including discriminated unions. A library such as Airtight may
need mapped or conditional types to implement its schema API. Keep that type
machinery inside the library and expose concrete interfaces to domain callers.

Airtight deliberately omits `oneOf` and `anyOf`. Choose a decoding strategy
based on how the input varies.

- **A few fields depend on each other.** For a delivery, decode a method enum
  and optional address and pickup-location fields. Then validate that shipping
  has an address and pickup has a location, rejecting incompatible combinations.
  When shipping code needs a required address, construct a validated
  `ShippingDelivery extends Delivery` with that field required.
- **Each kind has its own payload.** Decode an envelope with a `type` enum
  and an opaque `payload` (an Airtight field of type `any`). Switch on the
  decoded enum, decode the payload with that kind's schema, then pass the
  result to its typed handler. Reject an unrecognized kind at the boundary.

## Where code goes

Identify what the operation does and who owns the result.

| Operation | Home |
|-----------|------|
| Performs an internal step for one class | A private method on that class, even if it never reads `this` |
| Reads or updates an application record | The entity, service or storage class responsible for the record |
| Decodes an external format | The class responsible for accepting that format |
| Computes on interchangeable values | A helper named for the value, such as `money.ts` for `Money` and `addMoney` |
| Implements a generic operation such as slug generation | A helper module. Move it to the utility package when another package needs it, and to its own library when other apps need it. |

An entity retains its identity when its contents change. Two value objects
with equal contents are interchangeable. An invoice can own a `Money` value
without turning money into an entity. A file format can have a dedicated
decoder even when the decoded record has no identity.

### When ownership is unclear

When an operation has no clear owner yet, keep it temporarily in `helpers/`.
Revisit its placement when a change touches its callers. Move it when an
existing class owns its subject or when several operations reveal one concept.

### Signs of a misplaced helper

- A name such as `order-items.ts` suggests an owner. A name such as `utils.ts`
  gives the reader little help finding one.
- Several functions take the same record as their first parameter, or repeat
  the same constants and validation. Look for an owner that can guarantee those checks.
- Only one class calls the helper as part of its job, or the helper needs to
  read that class's private state or collaborators.
- A helper merely forwards a call. Check whether callers can use the owner
  directly while preserving the package's public API.

## Refactoring a calculation

Suppose three pricing functions all take the same invoice items and tax region.
If the invoice owns those values, put the subtotal, tax and total calculations
on the invoice. Callers can ask for `invoice.total` without passing the values
back to their owner. A rounding function used for many kinds of money can
remain with the money value type.

### Why statics are restricted

A call to `ReportExporter.exportReport()` names a concrete class. A caller that
injects an exporter instead can use the implementation bound in its mesh.
Mutable static fields are shared by all meshes using the same class, so a new
test mesh alone cannot isolate that state.

Use `create` and `decode` when construction needs a named entry point.
Put class-owned constants at module scope. A decorator
registry populated at import time may also live at module scope so a mesh can
read the registrations later.
