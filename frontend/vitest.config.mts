import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
export default defineConfig({ resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } }, test: { include: ['src/**/*.test.{ts,tsx}'],coverage:{include:['src/**/*.{ts,tsx}'],exclude:['src/**/*.test.{ts,tsx}','src/types/**'],reporter:['text','json-summary']} } });
