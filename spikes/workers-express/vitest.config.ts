import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    env: {
      DATABASE_URL:
        process.env.DATABASE_TEST_URL ||
        'postgres://automora_app:automora_pass@localhost:5432/automora_test',
      DATABASE_TEST_URL:
        process.env.DATABASE_TEST_URL ||
        'postgres://automora_app:automora_pass@localhost:5432/automora_test',
      JWT_SECRET: 'automora_spike_test_secret_key_32chars',
      NODE_ENV: 'test',
    },
    alias: {
      'cloudflare:node': fileURLToPath(new URL('./src/cloudflare-node-mock.ts', import.meta.url)),
    },
  },
});
