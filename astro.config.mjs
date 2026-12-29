import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  base: '/launch',
  trailingSlash: 'always',
  build: { format: 'directory' },
  server: { port: 4346 },
});
