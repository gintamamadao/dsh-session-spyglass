// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'

import { apply, inject } from '../src/client.js'
import type { SessionsSnapshot, SessionStatus } from '../src/logic.js'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

interface Registered {
  name: string
  options: any
  component: any
}

function createStore<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => value,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    set: (next: T) => {
      value = next
      for (const listener of [...listeners]) listener()
    },
  }
}

function setup(
  sessions: SessionsSnapshot,
  statusEntries: Record<string, SessionStatus>,
  localeTranslate: (key: string) => string | undefined = () => undefined,
) {
  const registered: Registered[] = []
  const opened: string[] = []
  const marked: string[] = []
  const sessionsStore = createStore(sessions)
  const statusStore = createStore(new Map(Object.entries(statusEntries)))
  const ctx: any = {
    effect(fn: () => any) { return fn() },
    locale: {
      register() { return () => {} },
      bind: () => localeTranslate,
    },
    slots: {
      inject(_name: string, callback: () => any) { return callback() },
      register(options: any, component: any) {
        registered.push({ name: options.name, options, component })
        return () => {}
      },
    },
    sessions: { list: sessionsStore },
    uiSession: {
      sessionStatus: Object.assign(statusStore, {
        mark: async (id: string) => { marked.push(id) },
      }),
    },
    uiWorkspace: { openSession: (id: string) => { opened.push(id) } },
  }
  apply(ctx)
  const overlay = registered.find((entry) => entry.name === 'shell.overlay')!
  const section = registered.find((entry) => entry.name === 'conversation.session.panel.section')!
  return { ctx, registered, opened, marked, sessionsStore, statusStore, overlay, section }
}

const roots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLElement }> = []

function mount(component: any, props?: Record<string, unknown>): HTMLElement {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push({ root, container })
  return container
}

async function render(container: HTMLElement, component: any, props?: Record<string, unknown>): Promise<void> {
  const entry = roots.find((r) => r.container === container)!
  await act(async () => {
    entry.root.render(React.createElement(component, props))
  })
}

afterEach(async () => {
  for (const { root, container } of roots.splice(0).reverse()) {
    await act(async () => { root.unmount() })
    container.remove()
  }
  window.localStorage.clear()
})

describe('dsh-glance client module', () => {
  it('declares the DSH client injections', () => {
    expect(inject).toEqual([
      'slots',
      'sessions',
      'uiSession',
      'uiSession.sessionStatus',
      'uiWorkspace',
      'locale',
    ])
  })

  it('registers the overlay bubble and the session-panel section', () => {
    const { registered } = setup({ ids: [], byId: {} }, {})
    expect(registered.map((entry) => entry.name)).toEqual([
      'shell.overlay',
      'conversation.session.panel.section',
    ])
    expect(registered[0].options).toEqual({ name: 'shell.overlay', id: 'session-glance', order: 40 })
    expect(registered[1].options).toMatchObject({
      name: 'conversation.session.panel.section',
      id: 'dsh-glance',
      order: 20,
    })
    expect(registered[1].options.label()).toBe('会话总览')
    expect(typeof registered[0].component).toBe('function')
    expect(typeof registered[1].component).toBe('function')
  })

  it('derives the session-panel label from the locale service when available', () => {
    const { registered } = setup({ ids: [], byId: {} }, {}, (key) => `T:${key}`)
    expect(registered[1].options.label()).toBe('T:title')
  })
})

describe('dsh-glance bubble', () => {
  it('prioritises waiting sessions, opens the panel, and navigates to the session', async () => {
    const now = Date.now()
    const { overlay, opened } = setup(
      {
        ids: ['w1', 'd1', 'r1'],
        byId: {
          w1: { displayTitle: '等审批', cwd: '/Users/me/proj', origin: 'ui', updatedAt: now },
          d1: { displayTitle: '看结果', cwd: '/tmp/done', origin: 'ui', updatedAt: now },
          r1: { displayTitle: '正在跑', cwd: '/tmp/run', origin: 'ui', updatedAt: now },
        },
      },
      {
        w1: { running: true, pendingInteraction: { key: 'k1', kind: 'approval', toolName: 'bash' } },
        d1: { completionUnread: true },
        r1: { running: true },
      },
    )
    const container = mount(overlay.component)
    await render(container, overlay.component)

    const button = document.querySelector<HTMLButtonElement>('.dsh-sb-btn')
    expect(button).not.toBeNull()
    expect(button!.getAttribute('aria-label')).toBe('等你处理 1，完成未读 1，运行中 1')
    expect(button!.querySelector('.dsh-sb-disc')!.textContent).toBe('1')
    expect(button!.querySelector('.dsh-sb-ring')).not.toBeNull()
    expect(button!.querySelector('.dsh-sb-bubble')).toBeNull()

    await act(async () => { button!.click() })
    const dialog = document.getElementById('dsh-glance-panel')
    expect(dialog).not.toBeNull()
    expect(dialog!.textContent).toContain('1 等你处理')
    expect(dialog!.textContent).toContain('1 完成未读')
    expect(dialog!.textContent).toContain('1 运行中')
    expect(dialog!.textContent).toContain('等审批')
    expect(dialog!.textContent).toContain('proj')
    expect(dialog!.textContent).toContain('等你授权 · bash')

    const row = Array.from(dialog!.querySelectorAll<HTMLButtonElement>('button'))
      .find((item) => item.getAttribute('title') === '等审批')
    expect(row).toBeDefined()
    await act(async () => { row!.click() })
    expect(opened).toEqual(['w1'])
    expect(document.getElementById('dsh-glance-panel')).toBeNull()
  })

  it('shows the idle bubble and recent sessions when there is no active work', async () => {
    const now = Date.now()
    const { overlay, opened } = setup(
      {
        ids: ['recent'],
        byId: { recent: { displayTitle: '最近的会话', cwd: '/Users/me/work', updatedAt: now - 5000 } },
      },
      {},
    )
    const container = mount(overlay.component)
    await render(container, overlay.component)

    const button = document.querySelector<HTMLButtonElement>('.dsh-sb-btn')
    expect(button).not.toBeNull()
    expect(button!.querySelector('.dsh-sb-disc')).toBeNull()
    expect(button!.querySelector('.dsh-sb-bubble')).not.toBeNull()
    expect(button!.getAttribute('aria-label')).toBe('没有进行中的会话，点开看最近会话')

    await act(async () => { button!.click() })
    const dialog = document.getElementById('dsh-glance-panel')
    expect(dialog).not.toBeNull()
    expect(dialog!.getAttribute('aria-label')).toBe('最近会话')
    expect(dialog!.textContent).toContain('最近的会话')
    expect(dialog!.textContent).toContain('work')

    const row = Array.from(dialog!.querySelectorAll<HTMLButtonElement>('button'))
      .find((item) => item.getAttribute('title') === '最近的会话')
    await act(async () => { row!.click() })
    expect(opened).toEqual(['recent'])
  })

  it('marks an unread session as read through the official status service', async () => {
    const { section, marked } = setup(
      { ids: ['done'], byId: { done: { displayTitle: '读完了', origin: 'ui' } } },
      { done: { completionUnread: true } },
    )
    const container = mount(section.component)
    await render(container, section.component, {})

    const markButton = Array.from(container.querySelectorAll<HTMLButtonElement>('button'))
      .find((item) => item.getAttribute('title') === '标为已读')
    expect(markButton).toBeDefined()
    await act(async () => { markButton!.click() })
    expect(marked).toEqual(['done'])
  })

  it('steps aside while the session-panel section is mounted', async () => {
    const { overlay, section } = setup(
      { ids: ['run'], byId: { run: { displayTitle: '正在跑', origin: 'ui', updatedAt: Date.now() } } },
      { run: { running: true } },
    )

    const sectionContainer = mount(section.component)
    await render(sectionContainer, section.component, {})
    const boardContainer = mount(overlay.component)
    await render(boardContainer, overlay.component)
    expect(document.querySelector('.dsh-sb-btn')).toBeNull()

    await act(async () => {
      roots.find((r) => r.container === sectionContainer)!.root.unmount()
    })
    expect(document.querySelector('.dsh-sb-btn')).not.toBeNull()
  })
})
