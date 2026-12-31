/**
 * Pure state/geometry helpers for dsh-session-spyglass. Kept free of React and DOM so
 * the status aggregation, bubble summary and panel layout are unit-testable.
 */

export const POS_KEY = 'dsh-session-board:pos'
export const LEGACY_ACK_KEY = 'dsh-session-board:ackAt'
export const DEFAULT_POS = { top: 76, right: 24 } as const
export const BUBBLE = 40
export const EDGE = 8
export const MAX_ROWS = 30
export const RECENT_LIMIT = 5
export const DRAG_MOUSE = 4
export const DRAG_TOUCH = 9

export interface Position {
  top: number
  right: number
}

export interface Viewport {
  w: number
  h: number
}

export interface SessionInteraction {
  key?: unknown
  toolName?: unknown
  kind?: unknown
}

export interface SessionMeta {
  displayTitle?: string | null
  title?: string | null
  cwd?: string
  parentId?: string | null
  origin?: string
  updatedAt?: string | number | null
  blank?: boolean
}

export interface SessionsSnapshot {
  ids: string[]
  byId: Record<string, SessionMeta | undefined>
}

export interface SessionStatus {
  running?: boolean
  pendingInteraction?: SessionInteraction | boolean | null
  completionUnread?: boolean
}

export interface SnapshotSource<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

export type GlanceRowState = 'waiting' | 'done' | 'running'

type InternalRowState = GlanceRowState | 'idle'

export interface GlanceRow {
  id: string
  title: string
  cwd: string
  state: GlanceRowState
  since: number
  subagents: number
  tool?: string
  kind?: string
}

export interface RecentRow {
  id: string
  title: string
  cwd: string
  updatedAt: number
}

export interface SinceEntry {
  state: GlanceRowState
  key?: string
  at: number
}

export interface GlanceTracker {
  map: Map<string, SinceEntry>
  now: () => number
}

interface RawRow {
  id: string
  meta: SessionMeta | undefined
  state: InternalRowState
  st: SessionStatus
  childWaiting?: SessionInteraction | boolean | null
  subagents?: number
}

interface ChildAggregate {
  count: number
  running: number
  waiting: number
  interaction: SessionInteraction | boolean | null | undefined
}

function interactionKey(interaction: SessionInteraction | boolean | null | undefined): string | undefined {
  return interaction && typeof interaction === 'object' && typeof interaction.key === 'string'
    ? interaction.key
    : undefined
}

function interactionField(
  interaction: SessionInteraction | boolean | null | undefined,
  field: 'toolName' | 'kind',
): string | undefined {
  return interaction && typeof interaction === 'object' && typeof interaction[field] === 'string'
    ? interaction[field] as string
    : undefined
}

export type WaitingKey = 'waitingApproval' | 'waitingAnswer' | 'waitingGeneric'

/** 把官方交互类型映射到文案键，由界面层按当前语言翻译。 */
export function waitingKey(kind: unknown): WaitingKey {
  if (kind === 'approval') return 'waitingApproval'
  if (kind === 'question' || kind === 'plan-review') return 'waitingAnswer'
  return 'waitingGeneric'
}

/**
 * 把两个官方快照折成面板行；子代理汇总到父会话。
 * 纯函数：不读 DOM、不写 store，便于核对。
 */
export function classify(
  sessions: SessionsSnapshot | undefined,
  status: ReadonlyMap<string, SessionStatus> | undefined,
  tracker: GlanceTracker,
): GlanceRow[] {
  const byId = sessions?.byId || {}
  const ids = new Set<string>([...(sessions?.ids || []), ...(status?.keys() ?? [])])
  const seen = new Set<string>()
  const childAgg = new Map<string, ChildAggregate>()
  const rows: RawRow[] = []
  const listLoaded = (sessions?.ids || []).length > 0

  for (const id of ids) {
    const st = status?.get(id)
    if (!st) continue
    const meta = byId[id]
    const waiting = Boolean(st.pendingInteraction)
    // 列表里已经没有的会话不再显示（否则会留下点不动的幽灵行）；
    // 但列表还没加载出来时（首帧 / 拉取失败），保留正在等我处理的会话
    if (!meta && (listLoaded || !waiting)) continue
    const state: InternalRowState = waiting ? 'waiting' : st.running ? 'running' : st.completionUnread ? 'done' : 'idle'
    if (meta && meta.origin === 'subagent') {
      if (meta.parentId) {
        const agg = childAgg.get(meta.parentId) || { count: 0, running: 0, waiting: 0, interaction: null }
        // 只数还在跑的/在等你的子代理，已结束的不计入「· N 子代理」
        if (state === 'running' || state === 'waiting') agg.count += 1
        if (state === 'waiting') {
          agg.waiting += 1
          agg.interaction = st.pendingInteraction
        } else if (state === 'running') {
          agg.running += 1
        }
        childAgg.set(meta.parentId, agg)
      }
      continue
    }
    seen.add(id)
    rows.push({ id, meta, state, st })
  }

  // 子代理活动并回父会话；父会话本身空闲也要冒出来
  for (const [parentId, agg] of childAgg) {
    if (!agg.waiting && !agg.running) continue
    let row = rows.find((r) => r.id === parentId)
    if (!row) {
      const st = status?.get(parentId)
      if (!st) continue
      row = { id: parentId, meta: byId[parentId], state: 'idle', st }
      rows.push(row)
    }
    if (agg.waiting) {
      row.state = 'waiting'
      row.childWaiting = agg.interaction
    } else if (row.state === 'idle') {
      // 已完成的父会话不因为子代理还在跑就被降级成 running（done 优先级更高）
      row.state = 'running'
    }
    row.subagents = agg.count
  }

  const out: GlanceRow[] = []
  for (const row of rows) {
    // 空闲行不入列表，同时清掉旧计时，避免同一会话再次开跑时沿用上一轮的时间
    if (row.state === 'idle') {
      tracker.map.delete(row.id)
      continue
    }
    const interaction = row.childWaiting || row.st.pendingInteraction
    const key = interactionKey(interaction)
    const rowState: GlanceRowState = row.state
    const prev = tracker.map.get(row.id)
    if (!prev || prev.state !== rowState || prev.key !== key) {
      tracker.map.set(row.id, { state: rowState, key, at: tracker.now() })
    }
    const at = tracker.map.get(row.id)!.at
    out.push({
      id: row.id,
      title: (row.meta && (row.meta.displayTitle || row.meta.title)) || '',
      cwd: row.meta && row.meta.cwd ? row.meta.cwd.split('/').filter(Boolean).pop() || '' : '',
      state: rowState,
      since: at,
      subagents: row.subagents || 0,
      tool: interactionField(interaction, 'toolName'),
      kind: interactionField(interaction, 'kind'),
    })
  }
  // 回收已消失会话的计时条目
  for (const id of [...tracker.map.keys()]) {
    if (!seen.has(id) && !childAgg.has(id)) tracker.map.delete(id)
  }

  const rank: Record<GlanceRowState, number> = { waiting: 0, done: 1, running: 2 }
  out.sort((a, b) => rank[a.state] - rank[b.state] || a.since - b.since)
  return out
}

/** 最近活跃的会话：按宿主给的 updatedAt 倒序，排除子代理与从未用过的空会话 */
export function listRecent(sessions: SessionsSnapshot | undefined, limit: number): RecentRow[] {
  const byId = sessions?.byId || {}
  const out: RecentRow[] = []
  for (const id of sessions?.ids || []) {
    const meta = byId[id]
    if (!meta || meta.origin === 'subagent' || meta.blank) continue
    out.push({
      id,
      title: meta.displayTitle || meta.title || '',
      cwd: meta.cwd ? meta.cwd.split('/').filter(Boolean).pop() || '' : '',
      updatedAt: Number(meta.updatedAt) || 0,
    })
  }
  out.sort((a, b) => b.updatedAt - a.updatedAt)
  return out.slice(0, limit)
}

export type AgoUnit = 'second' | 'minute' | 'hour' | 'day'

export interface AgoValue {
  n: number
  unit: AgoUnit
}

/** 返回时长的数值与单位，由界面层按当前语言格式化。 */
export function agoValue(ts: number, now: number): AgoValue {
  const sec = Math.max(0, Math.round((now - ts) / 1000))
  if (sec < 60) return { n: sec, unit: 'second' }
  const min = Math.floor(sec / 60)
  if (min < 60) return { n: min, unit: 'minute' }
  const hr = Math.floor(min / 60)
  if (hr < 24) return { n: hr, unit: 'hour' }
  return { n: Math.floor(hr / 24), unit: 'day' }
}

export function readPos(storage: Pick<Storage, 'getItem'> = window.localStorage): Position {
  try {
    const raw = storage.getItem(POS_KEY)
    const parsed = raw ? JSON.parse(raw) as Partial<Position> | null : null
    if (parsed && typeof parsed.top === 'number' && typeof parsed.right === 'number'
      && Number.isFinite(parsed.top) && Number.isFinite(parsed.right)) {
      return { top: parsed.top, right: parsed.right }
    }
  } catch {
    /* 忽略 */
  }
  return { ...DEFAULT_POS }
}

export function savePos(pos: Position, storage: Pick<Storage, 'setItem'> = window.localStorage): void {
  try {
    storage.setItem(POS_KEY, JSON.stringify(pos))
  } catch {
    /* 忽略 */
  }
}

export function clampPos(pos: Position, w: number, h: number): Position {
  return {
    top: Math.min(Math.max(EDGE, pos.top), Math.max(EDGE, h - BUBBLE - EDGE)),
    right: Math.min(Math.max(EDGE, pos.right), Math.max(EDGE, w - BUBBLE - EDGE)),
  }
}

export type GlanceLevel = 'waiting' | 'done' | 'running' | 'idle'

export interface BoardSummary {
  waitingCount: number
  unreadCount: number
  runningCount: number
  level: GlanceLevel
  idle: boolean
  shown: number
  numText: string
  numSize: number
  hidden: number
}

export function summarizeRows(rows: readonly GlanceRow[]): BoardSummary {
  const waitingCount = rows.filter((r) => r.state === 'waiting').length
  const unreadCount = rows.filter((r) => r.state === 'done').length
  const runningCount = rows.filter((r) => r.state === 'running').length
  const level: GlanceLevel = waitingCount ? 'waiting' : unreadCount ? 'done' : runningCount ? 'running' : 'idle'
  const idle = level === 'idle'
  // 数字只数「最急那一类」：有人等就用等待数，否则完成数，否则运行数
  const shown = idle ? 0 : level === 'waiting' ? waitingCount : level === 'done' ? unreadCount : runningCount
  const numText = shown > 99 ? '99+' : String(shown)
  const numSize = numText.length > 2 ? 11 : numText.length > 1 ? 13 : 15
  const hidden = Math.max(0, rows.length - MAX_ROWS)
  return { waitingCount, unreadCount, runningCount, level, idle, shown, numText, numSize, hidden }
}

export function selectRecentOnly(
  recent: readonly RecentRow[],
  activeIds: ReadonlySet<string>,
  limit = RECENT_LIMIT,
): RecentRow[] {
  return recent.filter((r) => !activeIds.has(r.id)).slice(0, limit)
}

export interface PanelLayout {
  panelWidth: number
  openUp: boolean
  panelMaxHeight: number
  panelLeft: number
  panelStyle: Record<string, number>
}

export function computePanelLayout(safePos: Position, viewport: Viewport): PanelLayout {
  // 面板几何：横向按剩余宽收敛，纵向靠下时改为向上弹
  const panelWidth = Math.min(560, Math.max(240, viewport.w - 2 * EDGE))
  const spaceAbove = safePos.top - EDGE - 12
  const spaceBelow = viewport.h - (safePos.top + BUBBLE) - EDGE - 12
  const openUp = spaceBelow < 180 && spaceAbove > spaceBelow
  const panelMaxHeight = Math.max(96, Math.min(320, openUp ? spaceAbove : spaceBelow))
  const panelLeft = Math.max(EDGE, Math.min(viewport.w - panelWidth - EDGE, viewport.w - safePos.right - panelWidth))
  const panelStyle: Record<string, number> = openUp
    ? { left: panelLeft, bottom: viewport.h - safePos.top + EDGE, maxHeight: panelMaxHeight }
    : { left: panelLeft, top: safePos.top + BUBBLE + EDGE, maxHeight: panelMaxHeight }
  return { panelWidth, openUp, panelMaxHeight, panelLeft, panelStyle }
}
