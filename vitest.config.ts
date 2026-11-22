import { defineConfig } from 'vitest/config';

try {
  process.loadEnvFile('.env');
} catch {}
process.env.NODE_ENV = 'test';

export default defineConfig({ test: { include: ['src/**/*.test.ts', 'test/**/*.test.ts'], fileParallelism: false, testTimeout: 20000 } });
