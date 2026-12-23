# Transaction repeated-activity review

## Problem hypothesis

Users reviewing transaction history may benefit from seeing groups of similar
ledger activity, such as repeated payments to the same counterparty or repeated
payments of the same amount and asset. This could make manual review easier,
especially after an account is shared or used by several people.

This is a navigation aid, not a determination of fraud, error, or intent. The
feature must not call repeated activity suspicious, recommend cancellation or
refund, or suggest that a payment should be blocked.

## User need

### Evidence available in this repository

- Transaction history already exposes timestamp, status, direction, amount,
  asset, operation type, source, destination, memo, ledger, and hash.
- The history page supports date, asset, direction, status, type, and account
  filters.
- The transaction table and details drawer provide a transaction-review surface.
- Contact and transaction data already support normalized addresses.

### Validation needed before commitment

There is no repository evidence yet that users ask for repeated-activity
grouping, or a specified threshold for "repeated". Product validation should
first establish:

1. What users mean by repeated: exact repeats, the same counterparty, or a
   regular cadence.
2. Which fields reduce review effort without false grouping.
3. The history window users expect: loaded page, date range, or full account.
4. Whether the feature should be informational, filterable, or expandable.

Recommended research is a 5-10 person usability or support-review exercise
using existing transaction fixtures. Ask users to identify which rows they
would review and whether grouping affects understanding. No real customer
financial data should be used.

**User-need confidence: low to medium.** The workflow is plausible, but the
grouping semantics and repeat threshold are unvalidated.

## Technical feasibility

### Client-side result

A pure helper can derive review groups from the transactions already loaded by
the transaction-history endpoint. A conservative initial key should include:

- successful vs. failed/pending status
- operation type
- normalized active counterparty
- canonical asset and issuer
- exact amount
- calendar or rolling-time window, if a cadence rule is selected

The helper should return provenance-neutral metadata and leave the source
transactions intact. Suggested result shape:

```ts
interface RepeatedActivityGroup {
  key: string;
  transactionHashes: string[];
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
  matchFields: string[];
}
```

The UI could expose a neutral label such as "Repeated activity" and link to all
rows in the group. It should clearly distinguish "matches multiple filters" from
an assertion about the activity.

### Constraints

- The history currently loads paginated Horizon records. Client-only detection
  may miss older matches unless pagination/load-more guarantees the full window.
- Repeated hash dedupe is already implemented for record ingestion and is not
  enough for semantic grouping.
- Counters, assets, address aliases, memos, operation counts, and fees can make
  apparently identical payments different.
- Exact grouping can miss legitimate recurring patterns; broad grouping can
  create misleading clusters.
- Time windows should use explicit UTC or a user timezone. This should not
  overlap or redefine the pending timezone-preference work.

**Technical feasibility: medium.** A loaded-page MVP is straightforward, but
full-history semantics require product confirmation and possibly backend
support or cursor pagination.

## Overlap with existing work

There are overlapping pieces, but no existing repeated-activity grouping:

- [Transaction filters](/workspaces/chenpilot-client/src/components/dashboard/TransactionFilters.tsx)
  already filter status, type, asset, direction, date, and account.
- [Transaction details](/workspaces/chenpilot-client/src/components/dashboard/TransactionDetailsDrawer.tsx)
  is the existing transaction-review surface.
- [Transaction history utilities](/workspaces/chenpilot-client/src/utils/transactionHistory.ts)
  already merge and deduplicate repeated transaction hashes.
- [Transaction comparison](/workspaces/chenpilot-client/src/utils/transactionComparison.ts)
  compares transaction data for aggregate review, not pattern matching.
- [Contact activity](/workspaces/chenpilot-client/docs/CONTACT_ACTIVITY_EXPLORATION.md)
  establishes a pure-helper pattern for client-side activity matching.
- [Transaction receipt](/workspaces/chenpilot-client/docs/exploratory/shareable-transaction-receipt.md)
  is a separate record-sharing feature and should not be bundled into grouping.
- Open issue #714 proposes transaction timezone selection. Any future grouping
  window must align with that preference rather than introduce an independent
  timezone model.

## Scope and non-goals

### In scope for a future MVP

- A neutral repeated-activity filter or badge on the transaction history.
- Exact matches across fields agreed during validation.
- Explicit time-window and match-field labels.
- Existing pagination, table, drawer, RTL, and accessibility behavior.
- Unit tests for normalization, dedupe, missing metadata, and false-positive
  boundaries.

### Not in scope

- Fraud or suspicious-activity detection.
- Automatic blocking, refunds, cancellation, or account changes.
- Financial or compliance recommendations.
- Recommendations to trust or distrust a counterparty.
- Recurring-payment scheduling or transaction submission.
- Broad AI interpretation of transaction intent.

## Recommendation

**Prioritize as a low-to-medium candidate; do not implement yet.**

Proceed to discovery only if repeated activity has a validated user problem.
First produce a fixture-backed prototype or usability test that demonstrates:

1. A clear, agreed definition of repetition.
2. A bounded history window.
3. At least a 5-person review of false-positive and false-negative outcomes.
4. Confirmation that grouping adds value beyond the existing filters.

If that validation passes, implement as a client-side pure helper and filter
over the currently loaded transaction window. Use full-history or backend
matching only after pagination and match semantics are specified. This avoids
expanding scope into fraud inference or financial guidance.
