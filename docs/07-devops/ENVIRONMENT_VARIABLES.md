# Environment Variables Reference: Automora

All environment variables are validated at application bootstrap using Zod schema validation (`src/config/env.ts`). If a mandatory variable is missing or malformed, the application will refuse to start.

---

## 1. Variables Dictionary

| Variable Name        |   Type   | Required | Default                  | Description                                                        |
| :------------------- | :------: | :------: | :----------------------- | :----------------------------------------------------------------- |
| `NODE_ENV`           |  `enum`  |   Yes    | `development`            | Runtime environment (`development`, `test`, `production`).         |
| `PORT`               | `number` |    No    | `3000`                   | HTTP port on which the modular monolith listens.                   |
| `DATABASE_URL`       | `string` |   Yes    | -                        | PostgreSQL connection URI with credentials and schema.             |
| `DATABASE_POOL_MIN`  | `number` |    No    | `2`                      | Minimum active database pool connections.                          |
| `DATABASE_POOL_MAX`  | `number` |    No    | `10`                     | Maximum active database pool connections.                          |
| `REDIS_URL`          | `string` |   Yes    | `redis://localhost:6379` | Redis connection URI for caching and job queueing.                 |
| `JWT_SECRET`         | `string` |   Yes    | -                        | Secret key used to sign and verify JSON Web Tokens (min 32 chars). |
| `JWT_ACCESS_EXPIRY`  | `string` |    No    | `15m`                    | Lifetime of short-lived access tokens.                             |
| `JWT_REFRESH_EXPIRY` | `string` |    No    | `7d`                     | Lifetime of rotating refresh tokens.                               |
| `STORAGE_PROVIDER`   |  `enum`  |   Yes    | `local`                  | Asset storage backend (`local`, `s3`, `gcs`).                      |
| `S3_BUCKET_NAME`     | `string` |   Cond   | -                        | Required if `STORAGE_PROVIDER=s3`.                                 |
| `SMTP_HOST`          | `string` |   Yes    | `localhost`              | Outbound email SMTP host.                                          |
| `LOG_LEVEL`          |  `enum`  |    No    | `info`                   | Minimum log severity (`error`, `warn`, `info`, `debug`).           |
