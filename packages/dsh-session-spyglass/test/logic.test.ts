import { describe, expect, it } from 'vitest'

import {
  BUBBLE,
  DEFAULT_POS,
  EDGE,
  MAX_ROWS,
  POS_KEY,
  agoValue,
  clampPos,
  classify,
  computePanelLayout,
  listRecent,
  readPos,
  savePos,
  selectRecentOnly,
  summarizeRows,
  waitingKey,
} from '../src/logic.js'
import type {
  GlanceRow,
  GlanceTracker,
  RecentRow,
  SessionMeta,
  SessionsSnapshot,
  SessionStatus,
} from '../src/logic.js'

function makeTracker(now = 1000): { clock: { now: number }; tracker: GlanceTracker } {
  const clock = { now }
  return {
    clock,
    tracker: { map: new Map(), now: () => clock.now },
  }
}

function snapshot(metas: Record<string, SessionMeta>): SessionsSnapshot {
  return { ids: Object.keys(metas), byId: metas }
}

function statuses(entries: Record<string, SessionStatus>): Map<string, SessionStatus> {
  return new Map(Object.entries(entries))
}

function row(state: GlanceRow['state'], id = 's'): GlanceRow {
  return { id, title: id, cwd: '', state, since: 0, subagents: 0 }
}

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value) },
  }
}

describe('waitingKey', () => {
  it('maps interaction kinds to translation keys', () => {
    expect(waitingKey('approval')).toBe('waitingApproval')
    expect(waitingKey('question')).toBe('waitingAnswer')
    expect(waitingKey('plan-review')).toBe('waitingAnswer')
    expect(waitingKey('tool')).toBe('waitingGeneric')
    expect(waitingKey(undefined)).toBe('waitingGeneric')
  })
})

describe('classify', () => {
  it('classifies active sessions, aggregates subagents, and sorts by urgency', () => {
    const { tracker } = makeTracker()
    const sessions = snapshot({
      w1: { displayTitle: 'Waiting one', cwd: '/Users/me/project', origin: 'ui' },
      d1: { displayTitle: 'Done one', cwd: '/tmp/done', origin: 'ui' },
      r1: { title: 'Running one', cwd: '/tmp/run', origin: 'ui' },
      idle1: { displayTitle: 'Idle', origin: 'ui' },
      s1: { parentId: 'w1', origin: 'subagent' },
      s2: { parentId: 'w1', origin: 'subagent' },
      s3: { parentId: 'd1', origin: 'subagent' },
      s4: { parentId: 'd1', origin: 'subagent' },
    })
    const status = statuses({
      w1: { running: true, pendingInteraction: { key: 'parent', toolName: 'bash', kind: 'approval' } },
      d1: { completionUnread: true },
      r1: { running: true },
      idle1: {},
      s1: { running: true },
      s2: { pendingInteraction: { key: 'child', kind: 'question' } },
      s3: { running: true },
      s4: { completionUnread: true },
    })

    const rows = classify(sessions, status, tracker)
    expect(rows.map((r) => r.id)).toEqual(['w1', 'd1', 'r1'])
    expect(rows[0]).toMatchObject({
      id: 'w1',
      title: 'Waiting one',
      cwd: 'project',
      state: 'waiting',
      subagents: 2,
      kind: 'question',
    })
    // The child's waiting interaction wins over the parent's interaction.
    expect(rows[0].tool).toBeUndefined()
    expect(rows[1]).toMatchObject({
      id: 'd1',
      state: 'done',
      subagents: 1,
      title: 'Done one',
      cwd: 'done',
    })
    expect(rows[2]).toMatchObject({ id: 'r1', state: 'running', subagents: 0 })
  })

  it('keeps the state timer until the state or interaction key changes', () => {
    const { clock, tracker } = makeTracker(1000)
    const sessions = snapshot({ s: { displayTitle: 'A', cwd: '/Users/x/proj' } })

    let rows = classify(sessions, statuses({ s: { running: true } }), tracker)
    expect(rows[0].since).toBe(1000)

    clock.now = 1500
    rows = classify(sessions, statuses({ s: { running: true } }), tracker)
    expect(rows[0].since).toBe(1000)

    clock.now = 2000
    rows = classify(sessions, statuses({
      s: { running: true, pendingInteraction: { key: 'k1', toolName: 'edit', kind: 'approval' } },
    }), tracker)
    expect(rows[0].state).toBe('waiting')
    expect(rows[0].since).toBe(2000)
    expect(rows[0].tool).toBe('edit')
    expect(rows[0].kind).toBe('approval')

    clock.now = 3000
    rows = classify(sessions, statuses({
      s: { running: true, pendingInteraction: { key: 'k1', toolName: 'edit', kind: 'approval' } },
    }), tracker)
    expect(rows[0].since).toBe(2000)

    clock.now = 4000
    rows = classify(sessions, statuses({
      s: { running: true, pendingInteraction: { key: 'k2', toolName: 'edit', kind: 'approval' } },
    }), tracker)
    expect(rows[0].since).toBe(4000)

    clock.now = 5000
    rows = classify(sessions, statuses({ s: {} }), tracker)
    expect(rows).toEqual([])
    expect(tracker.map.has('s')).toBe(false)
  })

  it('filters ghost sessions once the list is loaded, but keeps waiting ghosts before it loads', () => {
    const { tracker } = makeTracker()
    const loaded = snapshot({ live: { displayTitle: 'Live' } })
    const rows = classify(loaded, statuses({
      live: { running: true },
      ghost: { pendingInteraction: { kind: 'approval' } },
    }), tracker)
    expect(rows.map((r) => r.id)).toEqual(['live'])

    const empty = snapshot({})
    const waitingGhost = classify(empty, statuses({
      ghost: { pendingInteraction: { kind: 'approval' } },
    }), tracker)
    expect(waitingGhost).toHaveLength(1)
    expect(waitingGhost[0]).toMatchObject({
      id: 'ghost',
      state: 'waiting',
      title: '',
      cwd: '',
    })
    expect(classify(empty, statuses({ ghost: { running: true } }), tracker)).toEqual([])
  })

  it('promotes an idle parent when a subagent is still running, but never downgrades done', () => {
    const { tracker } = makeTracker()
    const sessions = snapshot({
      p1: { displayTitle: 'Parent one' },
      c1: { parentId: 'p1', origin: 'subagent' },
      p2: { displayTitle: 'Parent two' },
      c2: { parentId: 'p2', origin: 'subagent' },
    })
    const rows = classify(sessions, statuses({
      p1: {},
      c1: { running: true },
      p2: { completionUnread: true },
      c2: { running: true },
    }), tracker)
    expect(rows.find((r) => r.id === 'p1')).toMatchObject({ state: 'running', subagents: 1 })
    expect(rows.find((r) => r.id === 'p2')).toMatchObject({ state: 'done', subagents: 1 })
  })

  it('can surface a parent from its status even when metadata is missing and children are active', () => {
    const { tracker } = makeTracker()
    const sessions: SessionsSnapshot = { ids: [], byId: {} }
    const rows = classify(sessions, statuses({
      parent: { running: true },
      child: { running: true },
    }), tracker)
    expect(rows).toEqual([])

    const withMeta = snapshot({ child: { parentId: 'parent', origin: 'subagent' } })
    const merged: SessionsSnapshot = { ids: withMeta.ids, byId: withMeta.byId }
    const rows2 = classify(merged, statuses({
      parent: { running: true },
      child: { running: true },
    }), tracker)
    expect(rows2.find((r) => r.id === 'parent')).toMatchObject({ state: 'running', subagents: 1 })
  })

  it('cleans up timers for sessions that disappeared', () => {
    const { tracker } = makeTracker()
    const sessions = snapshot({ a: { displayTitle: 'A' }, b: { displayTitle: 'B' } })
    classify(sessions, statuses({ a: { running: true }, b: { running: true } }), tracker)
    expect([...tracker.map.keys()].sort()).toEqual(['a', 'b'])

    classify(snapshot({ a: { displayTitle: 'A' } }), statuses({ a: { running: true } }), tracker)
    expect([...tracker.map.keys()]).toEqual(['a'])
  })
})

describe('listRecent', () => {
  it('sorts by updatedAt, excludes subagents and blank sessions, and respects the limit', () => {
    const sessions = snapshot({
      a: { displayTitle: 'A', updatedAt: 100, cwd: '/a/b' },
      b: { title: 'B', updatedAt: '300', cwd: '/x/y' },
      c: { displayTitle: 'Blank', updatedAt: 999, blank: true },
      d: { displayTitle: 'Sub', updatedAt: 998, origin: 'subagent' },
      e: { updatedAt: 200, cwd: '/root/e' },
    })
    const all = listRecent(sessions, 10)
    expect(all.map((r) => r.id)).toEqual(['b', 'e', 'a'])
    expect(all[0]).toMatchObject({ title: 'B', cwd: 'y', updatedAt: 300 })
    expect(all[1]).toMatchObject({ title: '', cwd: 'e', updatedAt: 200 })
    expect(listRecent(sessions, 2).map((r) => r.id)).toEqual(['b', 'e'])
    expect(listRecent(undefined, 5)).toEqual([])
  })
})

describe('agoValue', () => {
  it('returns the elapsed value and unit', () => {
    expect(agoValue(0, 59_000)).toEqual({ n: 59, unit: 'second' })
    expect(agoValue(0, 60_000)).toEqual({ n: 1, unit: 'minute' })
    expect(agoValue(0, 3_600_000)).toEqual({ n: 1, unit: 'hour' })
    expect(agoValue(0, 86_400_000)).toEqual({ n: 1, unit: 'day' })
    expect(agoValue(1000, 0)).toEqual({ n: 0, unit: 'second' })
  })
})

describe('position storage and clamping', () => {
  it('reads defaults and rejects malformed or non-finite positions', () => {
    expect(readPos(fakeStorage())).toEqual(DEFAULT_POS)
    expect(readPos(fakeStorage({ [POS_KEY]: '{"top":12,"right":34}' }))).toEqual({ top: 12, right: 34 })
    expect(readPos(fakeStorage({ [POS_KEY]: 'not json' }))).toEqual(DEFAULT_POS)
    expect(readPos(fakeStorage({ [POS_KEY]: '{"top":"1","right":2}' }))).toEqual(DEFAULT_POS)
    expect(readPos(fakeStorage({ [POS_KEY]: '{"top":1e999,"right":2}' }))).toEqual(DEFAULT_POS)
  })

  it('saves positions and ignores storage failures', () => {
    const storage = fakeStorage()
    savePos({ top: 10, right: 20 }, storage)
    expect(storage.map.get(POS_KEY)).toBe('{"top":10,"right":20}')
    expect(() => savePos({ top: 1, right: 2 }, {
      setItem: () => { throw new Error('denied') },
    })).not.toThrow()
  })

  it('clamps positions into the viewport with the bubble size', () => {
    expect(clampPos({ top: 0, right: 0 }, 1280, 800)).toEqual({ top: EDGE, right: EDGE })
    expect(clampPos({ top: 1000, right: 2000 }, 1280, 800)).toEqual({
      top: 800 - BUBBLE - EDGE,
      right: 1280 - BUBBLE - EDGE,
    })
    expect(clampPos({ top: 20, right: 30 }, 30, 30)).toEqual({ top: EDGE, right: EDGE })
  })
})

describe('summarizeRows', () => {
  it('uses the most urgent category for the bubble number and label', () => {
    const rows = [
      row('waiting', 'w1'), row('waiting', 'w2'),
      row('done', 'd1'), row('done', 'd2'), row('done', 'd3'),
      row('running', 'r1'), row('running', 'r2'), row('running', 'r3'), row('running', 'r4'),
    ]
    expect(summarizeRows(rows)).toMatchObject({
      waitingCount: 2,
      unreadCount: 3,
      runningCount: 4,
      level: 'waiting',
      idle: false,
      shown: 2,
      numText: '2',
      numSize: 15,
      hidden: 0,
    })
    expect(summarizeRows(rows.filter((r) => r.state !== 'waiting'))).toMatchObject({
      level: 'done',
      shown: 3,
    })
    expect(summarizeRows([row('running', 'r1'), row('running', 'r2')])).toMatchObject({
      level: 'running',
      shown: 2,
    })
    expect(summarizeRows([])).toMatchObject({
      level: 'idle',
      idle: true,
      shown: 0,
      numText: '0',
    })
  })

  it('caps the bubble text, shrinks the font, and counts hidden rows', () => {
    const hundred: GlanceRow[] = Array.from({ length: 100 }, (_, i) => row('running', `r${i}`))
    expect(summarizeRows(hundred)).toMatchObject({ numText: '99+', numSize: 11, hidden: 100 - MAX_ROWS })
    const ten: GlanceRow[] = Array.from({ length: 10 }, (_, i) => row('running', `r${i}`))
    expect(summarizeRows(ten)).toMatchObject({ numText: '10', numSize: 13 })
    expect(summarizeRows([row('running', 'one')])).toMatchObject({ numText: '1', numSize: 15 })
  })
})

describe('recent selection', () => {
  it('excludes active session ids and applies the limit', () => {
    const recent: RecentRow[] = [
      { id: 'a', title: 'A', cwd: '', updatedAt: 3 },
      { id: 'b', title: 'B', cwd: '', updatedAt: 2 },
      { id: 'c', title: 'C', cwd: '', updatedAt: 1 },
    ]
    expect(selectRecentOnly(recent, new Set(['b']))).toEqual([recent[0], recent[2]])
    expect(selectRecentOnly(recent, new Set(), 2)).toEqual([recent[0], recent[1]])
  })
})

describe('computePanelLayout', () => {
  it('opens downward near the top and clamps the panel to the viewport', () => {
    const layout = computePanelLayout({ top: 76, right: 24 }, { w: 1280, h: 800 })
    expect(layout).toMatchObject({
      panelWidth: 560,
      openUp: false,
      panelMaxHeight: 320,
      panelLeft: 696,
      panelStyle: { left: 696, top: 124, maxHeight: 320 },
    })
  })

  it('opens upward when space below is tight and there is more room above', () => {
    const layout = computePanelLayout({ top: 740, right: 24 }, { w: 1280, h: 800 })
    expect(layout.openUp).toBe(true)
    expect(layout.panelStyle).toEqual({ left: 696, bottom: 68, maxHeight: 320 })
  })

  it('shrinks the panel and keeps a minimum height in a small viewport', () => {
    const layout = computePanelLayout({ top: 100, right: 10 }, { w: 300, h: 200 })
    expect(layout).toMatchObject({
      panelWidth: 284,
      openUp: true,
      panelMaxHeight: 96,
      panelLeft: 8,
    })
    expect(layout.panelStyle).toEqual({ left: 8, bottom: 108, maxHeight: 96 })
  })
})
