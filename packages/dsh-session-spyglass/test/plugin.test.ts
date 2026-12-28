import { expect, it } from 'vitest'

import { apply } from '../src/index.js'

it('keeps the Host half as a no-op bundle row', () => {
  expect(apply()).toBeUndefined()
})
