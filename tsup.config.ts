import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['bin/rune.ts'],
  outDir: 'dist',
  clean: true,
  target: 'node22',
  format: ['esm'],
  platform: 'node',
  sourcemap: false,
  dts: false,
  splitting: false,
  bundle: true,
});
