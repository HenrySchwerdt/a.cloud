import { defineConfig } from 'vitest/config'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import inertia from '@inertiajs/vite'
import laravel from 'laravel-vite-plugin'
import { fileURLToPath } from 'node:url'
import { compress } from './scripts/compress.ts'

const sonnerStylesheet = {
  name: 'sonner-stylesheet',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!/node_modules[\\/]sonner[\\/]dist[\\/]index\.mjs/.test(id)) return null
    return code.replace("if (!code || typeof document == 'undefined') return", 'return')
  },
}

export default defineConfig({
  plugins: process.env.VITEST
    ? [react()]
    : [
        laravel({ input: 'resources/js/app.tsx', refresh: ['resources/views/**'], detectTls: false }),
        inertia(),
        sonnerStylesheet,
        tailwindcss(),
        react(),
        babel({ presets: [reactCompilerPreset()] }),
        compress(),
      ],
  resolve: { alias: { '@': fileURLToPath(new URL('./resources/js', import.meta.url)) } },
  server: { host: 'localhost' },
  build: {
    target: 'es2023',
    sourcemap: false,
    chunkSizeWarningLimit: 400,
    rolldownOptions: {
      output: {
        codeSplitting: {
          inlineChunks: { maxSize: 24000 },
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
            { name: 'inertia', test: /node_modules[\\/](@inertiajs|axios|qs|laravel-precognition|lodash)/, priority: 20 },
          ],
        },
      },
    },
  },
  test: { include: ['resources/js/**/*.test.ts', 'resources/js/**/*.test.tsx', 'eslint/**/*.test.ts'], environment: 'node', testTimeout: 90_000, setupFiles: ['resources/js/features/calendar/engine/test-setup.ts'] },
})
