# Developer Guide: Adding a New Business Module

## 1. Module Creation Checklist

When introducing a new bounded context (e.g. `procurement` or `maintenance`):

1. **Create Directory Structure:**
   ```text
   src/modules/<new-module>/
   ├── domain/
   │   ├── entities/
   │   ├── value-objects/
   │   └── events/
   ├── application/
   │   ├── commands/
   │   └── queries/
   ├── infrastructure/
   │   └── repositories/
   ├── presentation/
   │   ├── controllers/
   │   └── dtos/
   └── index.ts
   ```
2. **Define Public API Contract (`index.ts`):** Export only public services, commands, DTOs, and domain events.
3. **Register Route Handlers:** Mount the presentation controllers in `src/index.ts`.
4. **Subscribe to Events:** If reacting to cross-module actions, register typed event listeners on the event bus.
5. **Verify Size Limits:** Ensure all newly created files conform to `<= 250 LOC`. Run `pnpm check-size`.
6. **Synchronize Documentation:** Add a module overview in `docs/` and update `docs/11-ai-development/IMPLEMENTATION_STATE.md`.
