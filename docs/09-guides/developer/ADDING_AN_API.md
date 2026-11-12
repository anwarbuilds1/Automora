# Developer Guide: Adding an API Endpoint

## 1. Step-by-Step API Implementation

Follow this sequence to implement a new API endpoint:

### Step 1: Define the Zod Request/Response DTO

Create `src/modules/<module>/presentation/dtos/<action>-dto.ts` (Keep under 100 lines):

```ts
import { z } from 'zod';

export const CreateLeadRequestSchema = z.object({
  companyName: z.string().min(2).max(100),
  contactEmail: z.string().email(),
  estimatedBudget: z.number().positive().optional(),
});

export type CreateLeadRequest = z.infer<typeof CreateLeadRequestSchema>;
```

### Step 2: Implement Application Command / Query Handler

Create `src/modules/<module>/application/commands/<action>-command.ts`:

- Execute domain validation.
- Enforce tenancy scope.
- Return a typed `Result<T, DomainError>`.

### Step 3: Implement HTTP Controller Method

In `src/modules/<module>/presentation/controllers/<name>-controller.ts`:

- Validate input using Zod schema.
- Extract tenant context from `req.tenantContext`.
- Invoke the application handler.
- Map domain result to standard RFC 7807 problem JSON or HTTP 200/201 response.

### Step 4: Write Integration Test

Add a test in `src/modules/<module>/__tests__/api.test.ts` asserting 200 on success and 422 on validation failure.
