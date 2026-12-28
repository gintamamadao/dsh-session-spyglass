import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { expect, it } from 'vitest'

const source = readFileSync(new URL('../dist/client.js', import.meta.url), 'utf8')

it('builds the DSH client wrapper with the expected id and exports', () => {
  let definition: any
  const sandbox = {
    window: { __ModuleLoader__: { load(value: any) { definition = value } } },
    console,
  }
  vm.runInNewContext(source, sandbox)
  expect(definition.id).toBe('dsh-session-spyglass')
  expect(typeof definition.factory).toBe('function')

  const fakeReact: any = {
    createElement: (...args: unknown[]) => args,
    useSyncExternalStore: (_subscribe: unknown, getSnapshot: () => unknown) => getSnapshot(),
    useCallback: (fn: unknown) => fn,
    useRef: (value: unknown) => ({ current: value }),
    useState: (value: unknown) => [typeof value === 'function' ? (value as () => unknown)() : value, () => {}],
    useMemo: (fn: () => unknown) => fn(),
    useEffect: () => {},
    useLayoutEffect: () => {},
  }
  const exports = definition.factory((name: string) => {
    if (name === 'react') return fakeReact
    if (name === 'react-dom') return {}
    throw new Error(`unexpected require: ${name}`)
  })
  expect(exports.inject).toEqual([
    'slots',
    'sessions',
    'uiSession',
    'uiSession.sessionStatus',
    'uiWorkspace',
    'locale',
  ])
  expect(typeof exports.apply).toBe('function')
})
