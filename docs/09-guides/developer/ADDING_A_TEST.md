# Developer Guide: Adding a Test

## 1. Unit Test Pattern (Vitest)

Unit tests live alongside domain code in `__tests__` directories or `*.test.ts` files. Keep test files focused and under 250 lines.

```ts
import { describe, it, expect } from 'vitest';
import { calculateGrossMargin } from '../domain/services/quotation-calculator';

describe('QuotationCalculator', () => {
  it('correctly computes gross margin percentage', () => {
    const totalCost = 8000;
    const sellingPrice = 10000;

    const margin = calculateGrossMargin(totalCost, sellingPrice);

    expect(margin).toBe(20.0);
  });

  it('rejects zero or negative selling prices with a DomainError', () => {
    expect(() => calculateGrossMargin(8000, 0)).toThrow();
  });
});
```

---

## 2. Integration Test Pattern

Integration tests test repositories against a real PostgreSQL instance:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '@/shared/infrastructure/database';

describe('PostgresQuotationRepository', () => {
  beforeEach(async () => {
    await db.query('BEGIN');
  });

  afterEach(async () => {
    await db.query('ROLLBACK');
  });

  it('enforces tenant isolation and rejects cross-tenant retrieval', async () => {
    // Assert tenant A cannot see tenant B quote
  });
});
```
