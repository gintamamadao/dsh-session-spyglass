import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    name: 'dsh-session-spyglass',
    environment: 'node',
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.ts'],
    },
  },
})
