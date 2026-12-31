/**
 * dsh-session-spyglass · 浏览器半
 *
 * 右上角一枚常驻气泡，分两态：
 *   有事     = 实心色圆 + 数字（最急类别：等你处理 > 完成未读 > 运行中）
 *   空闲     = 纯 CSS 画的三点小气泡
 *   子代理   = 汇总到父会话（父会话行显示「· N 子代理」）
 *
 * 数据只来自官方客户端状态，不发网络请求。
 */
import React from 'react'
import * as ReactDOM from 'react-dom'

import {
  BUBBLE,
  DEFAULT_POS,
  DRAG_MOUSE,
  DRAG_TOUCH,
  LEGACY_ACK_KEY,
  MAX_ROWS,
  RECENT_LIMIT,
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
} from './logic.js'
import type {
  GlanceTracker,
  Position,
  SessionsSnapshot,
  SessionStatus,
  SinceEntry,
  SnapshotSource,
  Viewport,
} from './logic.js'

const h = React.createElement

type Translate = (key: string) => string | undefined

interface LocaleService {
  register(ns: string, text: Record<string, Record<string, string>>): () => void
  bind(ns: string): Translate
}

interface SlotOptions {
  name: string
  id: string
  order?: number
  label?: () => string
}

interface SlotsService {
  inject(name: string, callback: () => (() => void) | void): () => void
  register(options: SlotOptions, component: (owner?: any) => React.ReactNode): () => void
}

interface GlanceClientContext {
  effect(callback: () => (() => void) | void, label?: string): unknown
  locale: LocaleService
  slots: SlotsService
  sessions?: { list?: SnapshotSource<SessionsSnapshot> }
  uiSession?: {
    sessionStatus?: SnapshotSource<Map<string, SessionStatus>>
  }
  uiWorkspace?: { openSession?: (id: string) => void }
}

interface SummaryItem {
  key: string
  n: number
  text: string
  color: string
}

interface RowNodeInfo {
  id: string
  title: string
  cwd: string
  dot: string
  meta: string
  time: string
  subagents?: number
}

interface BoardProps {
  ctx: GlanceClientContext
}

interface SectionPanelProps {
  ctx: GlanceClientContext
  dismissOverlay?: () => void
}

interface UseDragResult {
  dragged: () => boolean
  onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => void
  onPointerMove: (event: React.PointerEvent<HTMLButtonElement>) => void
  finish: () => void
}

    const STYLE_ID = 'dsh-glance-style'
    const PANEL_ID = 'dsh-glance-panel'

    /** 全部界面文案：跟随 DSH 语言切换；locale 不可用时逐条退回中文 */
    const NS = 'dsh-glance'
    export const MESSAGES: Record<'zh' | 'en', Record<string, string>> = {
      zh: {
        title: '会话总览',
        waiting: '等你处理',
        done: '完成未读',
        running: '运行中',
        recent: '最近会话',
        noActive: '没有进行中的会话',
        empty: '还没有用过的会话',
        emptyRecent: '还没有用过的会话（最多显示 {n} 条）',
        idleHint: '没有进行中的会话，点开看最近会话',
        waitingApproval: '等你授权',
        waitingAnswer: '等你回答',
        waitingGeneric: '等你处理',
        summaryJoin: '，',
        subagents: '· {n} 子代理',
        moreHidden: '还有 {n} 条未显示',
        untitled: '未命名会话',
        statusBoard: '会话状态板',
        agoSecond: '{n} 秒',
        agoMinute: '{n} 分钟',
        agoHour: '{n} 小时',
        agoDay: '{n} 天',
      },
      en: {
        title: 'Session overview',
        waiting: 'Waiting for you',
        done: 'Unread',
        running: 'Running',
        recent: 'Recent sessions',
        noActive: 'Nothing running',
        empty: 'No sessions yet',
        emptyRecent: 'No sessions yet (up to {n} shown)',
        idleHint: 'No sessions in progress. Open to see recent sessions',
        waitingApproval: 'Waiting for your approval',
        waitingAnswer: 'Waiting for your answer',
        waitingGeneric: 'Waiting for you',
        summaryJoin: ', ',
        subagents: '· {n} subagent(s)',
        moreHidden: '{n} more not shown',
        untitled: 'Untitled session',
        statusBoard: 'Session status board',
        agoSecond: '{n}s',
        agoMinute: '{n}m',
        agoHour: '{n}h',
        agoDay: '{n}d',
      },
    }
    let translate: Translate = () => undefined
    function tr(key: string, fallback: string, params?: Record<string, string | number>): string {
      let text: string
      try {
        text = translate(key) || fallback
      } catch {
        text = fallback
      }
      if (params) {
        for (const [name, value] of Object.entries(params)) {
          text = text.replaceAll(`{${name}}`, String(value))
        }
      }
      return text
    }
    /** 按当前语言取文案；locale 缺失或某个键没翻译时退回中文。 */
    function tx(key: string, params?: Record<string, string | number>): string {
      return tr(key, MESSAGES.zh[key] ?? key, params)
    }
    function waitingText(kind: unknown): string {
      return tx(waitingKey(kind))
    }
    const AGO_KEYS = {
      second: 'agoSecond',
      minute: 'agoMinute',
      hour: 'agoHour',
      day: 'agoDay',
    } as const
    function agoText(ts: number, now: number): string {
      const { n, unit } = agoValue(ts, now)
      return tx(AGO_KEYS[unit], { n })
    }

    const T = {
      text: 'var(--dsw-alias-label-primary, currentColor)',
      textSecondary: 'var(--dsw-alias-label-secondary, rgba(0,0,0,0.6))',
      textTertiary: 'var(--dsw-alias-label-tertiary, rgba(0,0,0,0.45))',
      surface: 'var(--dsw-alias-bg-layer-2, #ffffff)',
      surfaceRaised: 'var(--dsw-alias-bg-overlay, #f2f3f7)',
      border: 'var(--dsw-alias-border-l2, rgba(0,0,0,0.12))',
      hover: 'var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,0.06))',
      running: 'var(--dsw-alias-state-business-primary, #2563eb)',
      done: 'var(--dsw-alias-state-success-primary, #16a34a)',
      waiting: 'var(--dsw-alias-state-warn-primary, #d97706)',
    }

    const CSS = `
@keyframes dsh-sb-pulse { 0% { transform: scale(.9); opacity: .7 } 70% { transform: scale(1.28); opacity: 0 } 100% { opacity: 0 } }
.dsh-sb-ring { position: absolute; inset: -2px; border-radius: 50%; border: 2px solid currentColor; animation: dsh-sb-pulse 1.8s ease-out infinite; pointer-events: none }
.dsh-sb-ring-run { animation-duration: 3s; opacity: .5 }
.dsh-sb-disc { background: var(--dsh-sb-fill); color: #fff }
@supports (background: color-mix(in srgb, red 50%, #000)) {
  /* 主题的 state-* 都是 500 档（#f59e0b / #22c55e / #4176e6），白字压不住，
     压暗到 -700 档后三者对比度都 >= 4.5:1，色相仍跟随主题 */
  .dsh-sb-disc { background: color-mix(in srgb, var(--dsh-sb-fill) 66%, #000) }
}
.dsh-sb-idle { position: relative; background: transparent; border-radius: 50%; transition: background .15s ease, box-shadow .15s ease }
.dsh-sb-btn:hover .dsh-sb-idle, .dsh-sb-btn:focus-visible .dsh-sb-idle {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,0.06));
  box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l2, rgba(0,0,0,0.14));
}
.dsh-sb-bubble {
  position: relative;
  width: 22px; height: 16px;
  box-sizing: border-box;
  border: 1.5px solid currentColor;
  border-radius: 6px;
  color: var(--dsw-alias-label-tertiary, rgba(0,0,0,0.45));
  opacity: .9;
  transform: translateY(-2px);
  transition: opacity .15s ease;
}
/* 气泡里的三个点：一个圆点 + 两个阴影，省一层 DOM */
.dsh-sb-bubble::before {
  content: '';
  position: absolute;
  left: 50%; top: 50%;
  width: 3px; height: 3px;
  margin: -1.5px 0 0 -6.1px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 4.6px 0 0 currentColor, 9.2px 0 0 currentColor;
}
/* 尾巴：左下尖角，颜色跟描边一致 */
.dsh-sb-bubble::after {
  content: '';
  position: absolute;
  left: 3px;
  bottom: -4.5px;
  width: 6px; height: 5px;
  background: currentColor;
  clip-path: polygon(0 0, 100% 0, 0 100%);
}
.dsh-sb-btn:hover .dsh-sb-bubble, .dsh-sb-btn:focus-visible .dsh-sb-bubble { opacity: 1 }
.dsh-sb-btn { -webkit-tap-highlight-color: transparent }
.dsh-sb-btn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, #4176e6); outline-offset: 2px; border-radius: 50% }
@media (prefers-reduced-motion: reduce) { .dsh-sb-ring { animation: none; opacity: .45 } }
`

    /**
     * 状态起始时间放模块作用域：切换会话会让宿主按 session 重挂载整个 dock 子树，
     * 放组件 ref 里会整体归零。插件重载/整页刷新才清空。
     */
    const SINCE = new Map<string, SinceEntry>()
    const tracker: GlanceTracker = { map: SINCE, now: () => Date.now() }
    /** <style> 引用计数：多实例时最后一个卸载才移除 */
    const styleRef: { count: number; el: HTMLStyleElement | null } = { count: 0, el: null }

    /**
     * 会话面板分栏的挂载计数：> 0 表示面板正在显示。
     * 面板在时右上角气泡整块让位；面板收起后分栏卸载，气泡自动回来。
     */
    const panelPresence: { count: number; listeners: Set<() => void> } = { count: 0, listeners: new Set() }
    const getPanelPresence = () => panelPresence.count
    const subscribePanelPresence = (fn: () => void): (() => void) => {
      panelPresence.listeners.add(fn)
      return () => panelPresence.listeners.delete(fn)
    }
    function bumpPanelPresence(delta: number): void {
      panelPresence.count = Math.max(0, panelPresence.count + delta)
      for (const fn of [...panelPresence.listeners]) {
        try {
          fn()
        } catch {
          /* 忽略单个监听器 */
        }
      }
    }
    function usePanelPresent(): number {
      return React.useSyncExternalStore(subscribePanelPresence, getPanelPresence, getPanelPresence)
    }

    function useViewport(): Viewport {
      const [size, setSize] = React.useState<Viewport>(() => ({
        w: window.innerWidth || 1280,
        h: window.innerHeight || 800,
      }))
      React.useEffect(() => {
        const update = () => setSize({ w: window.innerWidth || 1280, h: window.innerHeight || 800 })
        window.addEventListener('resize', update)
        window.visualViewport?.addEventListener?.('resize', update)
        return () => {
          window.removeEventListener('resize', update)
          window.visualViewport?.removeEventListener?.('resize', update)
        }
      }, [])
      return size
    }

    function useDrag(
      pos: Position,
      setPos: React.Dispatch<React.SetStateAction<Position>>,
    ): UseDragResult {
      const dragRef = React.useRef<{
        x: number
        y: number
        top: number
        right: number
        limit: number
      } | null>(null)
      const movedRef = React.useRef(false)
      const posRef = React.useRef(pos)
      posRef.current = pos
      const threshold = (e: React.PointerEvent<HTMLButtonElement>): number =>
        (e && e.pointerType && e.pointerType !== 'mouse' ? DRAG_TOUCH : DRAG_MOUSE)
      return {
        dragged: () => movedRef.current,
        onPointerDown: (e) => {
          if (e.button !== undefined && e.button !== 0) return
          dragRef.current = { x: e.clientX, y: e.clientY, top: posRef.current.top, right: posRef.current.right, limit: threshold(e) }
          movedRef.current = false
          try {
            e.currentTarget.setPointerCapture?.(e.pointerId)
          } catch {
            /* 捕获失败仍可拖，靠 pointermove 冒泡 */
          }
        },
        onPointerMove: (e) => {
          const d = dragRef.current
          if (!d) return
          const dx = e.clientX - d.x
          const dy = e.clientY - d.y
          if (!movedRef.current && Math.hypot(dx, dy) > d.limit) movedRef.current = true
          if (!movedRef.current) return
          const next = clampPos({ top: d.top + dy, right: d.right - dx }, window.innerWidth || 1280, window.innerHeight || 800)
          posRef.current = next
          setPos(next)
        },
        finish: () => {
          if (dragRef.current && movedRef.current) savePos(posRef.current)
          dragRef.current = null
          // 拖拽结束后吞掉紧随其后的 click；用微任务复位，避免下次键盘激活被误吞
          window.setTimeout(() => {
            movedRef.current = false
          }, 0)
        },
      }
    }

    /** 通用 ObservableSnapshot 订阅；source 缺失时返回稳定的空快照 */
    function useSnapshot<T>(source: SnapshotSource<T> | undefined, pickEmpty: () => T): T {
      const emptyRef = React.useRef<T | null>(null)
      if (emptyRef.current === null) emptyRef.current = pickEmpty()
      const empty = emptyRef.current as T
      const getSnapshot = React.useCallback(() => {
        try {
          return (source && source.getSnapshot()) || empty
        } catch {
          return empty
        }
      }, [source, empty])
      const subscribe = React.useCallback(
        (fn: () => void) => {
          try {
            return source ? source.subscribe(fn) : () => {}
          } catch {
            return () => {}
          }
        },
        [source],
      )
      return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
    }

    const emptyMap = (): Map<string, SessionStatus> => new Map()
    const emptyList = (): SessionsSnapshot => ({ ids: [], byId: {} })

    function Portal({ children }: { children?: React.ReactNode }) {
      const [host, setHost] = React.useState<HTMLElement | null>(null)
      React.useLayoutEffect(() => {
        const el = document.createElement('div')
        el.setAttribute('data-dsh-glance', '')
        document.body.appendChild(el)
        setHost(el)
        return () => el.remove()
      }, [])
      if (!ReactDOM || typeof ReactDOM.createPortal !== 'function') return null
      return host ? ReactDOM.createPortal(children, host) : null
    }

    /**
     * 会话面板里的「会话总览」分栏：三色计数 + 活跃会话 + 最近 5 条。
     * 只有面板真的渲染它时才算「面板在」，气泡据此让位。
     */
    function SectionPanel({ ctx, dismissOverlay }: SectionPanelProps): React.ReactElement {
      const sessions = useSnapshot(ctx.sessions?.list, emptyList)
      const status = useSnapshot(ctx.uiSession?.sessionStatus, emptyMap)
      const [now, setNow] = React.useState<number>(() => Date.now())

      React.useEffect(() => {
        bumpPanelPresence(1)
        return () => bumpPanelPresence(-1)
      }, [])

      React.useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now()), 5000)
        return () => window.clearInterval(id)
      }, [])

      const rows = React.useMemo(() => classify(sessions, status, tracker), [sessions, status])
      const { waitingCount, unreadCount, runningCount } = summarizeRows(rows)
      const recent = React.useMemo(
        () => listRecent(sessions, RECENT_LIMIT + rows.length),
        [sessions, rows.length],
      )
      const activeIds = new Set(rows.map((r) => r.id))
      const recentOnly = selectRecentOnly(recent, activeIds)

      const openSession = (id: string): void => {
        try {
          ctx.uiWorkspace?.openSession?.(id)
        } catch {
          /* 导航失败时保持面板 */
        }
        // 面板以浮层呈现时，导航后要主动收起浮层（与 dsh-context 的做法一致）
        try {
          dismissOverlay?.()
        } catch {
          /* 停靠模式下没这个回调或它已自行处理 */
        }
      }

      const head: SummaryItem[] = [
        waitingCount ? { key: 'w', n: waitingCount, text: tx('waiting'), color: T.waiting } : null,
        unreadCount ? { key: 'u', n: unreadCount, text: tx('done'), color: T.done } : null,
        runningCount ? { key: 'r', n: runningCount, text: tx('running'), color: T.running } : null,
      ].filter((it): it is SummaryItem => it !== null)

      const rowNode = (item: RowNodeInfo): React.ReactElement => {
        const title = item.title || tx('untitled')
        return h(
          'div',
          {
            key: item.id,
            style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, padding: '1px 6px', borderRadius: 7 },
            onMouseEnter: (e) => {
              e.currentTarget.style.background = T.hover
            },
            onMouseLeave: (e) => {
              e.currentTarget.style.background = 'transparent'
            },
          },
          h('span', {
            style: { width: 6, height: 6, borderRadius: '50%', flex: '0 0 auto', background: item.dot },
          }),
          h(
            'button',
            {
              type: 'button',
              title,
              onClick: () => openSession(item.id),
              style: {
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flex: '1 1 auto',
                minWidth: 0,
                padding: '5px 0',
                border: 0,
                background: 'transparent',
                color: T.text,
                font: 'inherit',
                fontSize: 12.5,
                lineHeight: '18px',
                textAlign: 'left',
                cursor: 'pointer',
              },
            },
            h(
              'span',
              { style: { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
              title,
              item.cwd ? h('span', { style: { color: T.textTertiary } }, `  ${item.cwd}`) : null,
            ),
            item.meta ? h('span', { style: { color: T.textTertiary, fontSize: 11, flex: '0 0 auto' } }, item.meta) : null,
            h(
              'span',
              {
                style: {
                  color: T.textTertiary,
                  fontSize: 11,
                  flex: '0 0 auto',
                  minWidth: 44,
                  textAlign: 'right',
                  fontVariantNumeric: 'tabular-nums',
                },
              },
              item.time,
            ),
          ),
        )
      }

      const activeNodes = rows.slice(0, MAX_ROWS).map((r) =>
        rowNode({
          id: r.id,
          title: r.title,
          cwd: r.cwd,
          dot: r.state === 'waiting' ? T.waiting : r.state === 'done' ? T.done : T.running,
          meta:
            r.state === 'waiting'
              ? `${waitingText(r.kind)}${r.tool ? ` · ${r.tool}` : ''}`
              : r.state === 'done'
                ? tx('done')
                : tx('running'),
          time: agoText(r.since, now),
        }),
      )

      const recentNodes = recentOnly.map((r) =>
        rowNode({
          id: r.id,
          title: r.title,
          cwd: r.cwd,
          dot: T.border,
          meta: '',
          time: r.updatedAt ? agoText(r.updatedAt, now) : '',
        }),
      )

      return h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, padding: '0 2px 2px' } },
        h(
          'div',
          {
            style: {
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              padding: '2px 6px 6px',
              fontSize: 11,
              lineHeight: '14px',
              color: T.textTertiary,
            },
          },
          head.length
            ? head.map((it) =>
                h(
                  'span',
                  { key: it.key, style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
                  h('span', {
                    style: { width: 6, height: 6, borderRadius: '50%', background: it.color, flex: '0 0 auto' },
                  }),
                  `${it.n} ${it.text}`,
                ),
              )
            : h('span', { style: { opacity: 0.8 } }, tx('noActive')),
        ),
        ...activeNodes,
        activeNodes.length && recentNodes.length
          ? h(
              'div',
              {
                key: 'split',
                style: {
                  margin: '4px 6px 2px',
                  paddingTop: 6,
                  borderTop: `1px solid ${T.border}`,
                  fontSize: 11,
                  color: T.textTertiary,
                },
              },
              tx('recent'),
            )
          : null,
        ...recentNodes,
        !activeNodes.length && !recentNodes.length
          ? h(
              'div',
              { style: { padding: '8px 6px', fontSize: 12, color: T.textTertiary } },
              tx('empty'),
            )
          : null,
      )
    }

    function Board(props: BoardProps): React.ReactElement | null {
      const { ctx } = props
      const sessions = useSnapshot(ctx.sessions?.list, emptyList)
      const status = useSnapshot(ctx.uiSession?.sessionStatus, emptyMap)
      const viewport = useViewport()
      const [open, setOpen] = React.useState<boolean>(false)
      const [now, setNow] = React.useState<number>(() => Date.now())
      const [pos, setPos] = React.useState<Position>(readPos)
      const drag = useDrag(pos, setPos)
      const panelPresent = usePanelPresent()
      const bubbleRef = React.useRef<HTMLButtonElement | null>(null)
      const firstRowRef = React.useRef<HTMLButtonElement | null>(null)
      const panelRef = React.useRef<HTMLDivElement | null>(null)

      // 一次性清理早期版本留下的键
      React.useEffect(() => {
        try {
          window.localStorage.removeItem(LEGACY_ACK_KEY)
        } catch {
          /* 忽略 */
        }
      }, [])

      // <style> 引用计数，多实例时最后一个卸载才移除；layout 阶段注入，首帧就有样式
      React.useLayoutEffect(() => {
        if (styleRef.count === 0) {
          const existing = document.getElementById(STYLE_ID)
          const el: HTMLStyleElement = existing
            ? existing as HTMLStyleElement
            : document.createElement('style')
          if (!existing) {
            el.id = STYLE_ID
            el.textContent = CSS
            document.head.appendChild(el)
          }
          styleRef.el = el
        }
        styleRef.count += 1
        return () => {
          styleRef.count -= 1
          if (styleRef.count <= 0) {
            styleRef.el?.remove()
            styleRef.el = null
            styleRef.count = 0
          }
        }
      }, [])

      // 窗口变化后重新钳制并落盘，避免气泡跑到视口外
      React.useEffect(() => {
        setPos((current) => {
          const next = clampPos(current, viewport.w, viewport.h)
          if (next.top !== current.top || next.right !== current.right) {
            savePos(next)
            return next
          }
          return current
        })
      }, [viewport.w, viewport.h])

      // 展开时计时；打开瞬间立即校准 now
      React.useEffect(() => {
        if (!open) return undefined
        setNow(Date.now())
        const id = window.setInterval(() => setNow(Date.now()), 1000)
        return () => window.clearInterval(id)
      }, [open])

      // 面板出现时把气泡的展开态收掉：否则隐藏期间 1s 定时器与全局 Esc 监听仍在跑，
      // 面板关掉后气泡还会自己弹出来
      React.useEffect(() => {
        if (panelPresent) setOpen(false)
      }, [panelPresent])

      // 打开后把焦点送到第一行；Esc 关闭并还给气泡
      React.useEffect(() => {
        if (!open) return
        const target = firstRowRef.current || bubbleRef.current
        target?.focus?.()
      }, [open])

      React.useEffect(() => {
        if (!open) return undefined
        const onKey = (e: KeyboardEvent): void => {
          if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
          const panel = panelRef.current
          const focused = document.activeElement
          // 面板里、气泡上、或焦点本来就无处可去（BODY）时归我们；
          // 焦点已经回到输入框等外部控件时，Esc 属于它（取消补全/输入法），不抢
          const ours =
            !focused ||
            focused === document.body ||
            focused === bubbleRef.current ||
            Boolean(panel && panel.contains(focused))
          if (!ours) return
          e.stopPropagation()
          setOpen(false)
          bubbleRef.current?.focus?.()
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [open])

      const rows = React.useMemo(() => classify(sessions, status, tracker), [sessions, status])
      const boardSummary = summarizeRows(rows)
      const { waitingCount, unreadCount, runningCount, level, idle, shown, numText, numSize, hidden } = boardSummary
      // 没有活跃会话时，面板改为「最近 5 条」，所以气泡本身不再隐藏
      // 最近会话一直算：有活跃会话时作为面板下半段的补充，而不是整块消失
      const recent = React.useMemo(() => listRecent(sessions, RECENT_LIMIT + rows.length), [sessions, rows.length])

      const safePos = clampPos(pos, viewport.w, viewport.h)
      const shownColor = idle
        ? T.textTertiary
        : level === 'waiting'
          ? T.waiting
          : level === 'done'
            ? T.done
            : T.running
      // 展开后把三类计数一次列全：气泡只装最急那一类，其余在这里补上
      const summaryItems: SummaryItem[] = [
        waitingCount ? { key: 'w', n: waitingCount, text: tx('waiting'), color: T.waiting } : null,
        unreadCount ? { key: 'u', n: unreadCount, text: tx('done'), color: T.done } : null,
        runningCount ? { key: 'r', n: runningCount, text: tx('running'), color: T.running } : null,
      ].filter((it): it is SummaryItem => it !== null)
      const label = idle
        ? tx('idleHint')
        : [
            waitingCount ? `${tx('waiting')} ${waitingCount}` : '',
            unreadCount ? `${tx('done')} ${unreadCount}` : '',
            runningCount ? `${tx('running')} ${runningCount}` : '',
          ].filter(Boolean).join(tx('summaryJoin'))

      const openSession = (id: string): void => {
        try {
          ctx.uiWorkspace?.openSession?.(id)
        } catch {
          /* 导航失败时保持面板 */
        }
        setOpen(false)
      }

      const headStyle = {
        display: 'flex',
        flexWrap: 'wrap',
        gap: 12,
        padding: '6px 10px 7px',
        marginBottom: 2,
        borderBottom: `1px solid ${T.border}`,
        fontSize: 11,
        lineHeight: '14px',
        color: T.textTertiary,
      }

      const rowNode = (info: RowNodeInfo, index: number): React.ReactElement => {
        const title = info.title || tx('untitled')
        return h(
          'button',
          {
            key: info.id,
            ref: index === 0 ? firstRowRef : undefined,
            type: 'button',
            onClick: () => openSession(info.id),
            title,
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              width: '100%',
              textAlign: 'left',
              padding: '7px 10px',
              borderRadius: 8,
              border: 'none',
              background: 'transparent',
              color: T.text,
              cursor: 'pointer',
              font: 'inherit',
              fontSize: 13,
              lineHeight: '18px',
              whiteSpace: 'nowrap',
            },
            onMouseEnter: (e) => {
              e.currentTarget.style.background = T.hover
            },
            onMouseLeave: (e) => {
              e.currentTarget.style.background = 'transparent'
            },
          },
          h('span', {
            style: { width: 6, height: 6, borderRadius: '50%', flex: '0 0 auto', background: info.dot },
          }),
          h(
            'span',
            { style: { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } },
            title,
            info.cwd ? h('span', { style: { color: T.textTertiary } }, `  ${info.cwd}`) : null,
            info.subagents
              ? h('span', { style: { color: T.textTertiary } }, `  ${tx('subagents', { n: info.subagents })}`)
              : null,
          ),
          info.meta
            ? h('span', { style: { flex: '0 0 auto', color: T.textSecondary, fontSize: 12 } }, info.meta)
            : null,
          h(
            'span',
            { style: { flex: '0 0 auto', color: T.textTertiary, fontSize: 12, minWidth: 52, textAlign: 'right' } },
            info.time,
          ),
        )
      }

      const activeRows = rows.slice(0, MAX_ROWS).map((row, index) =>
        rowNode(
          {
            id: row.id,
            title: row.title,
            cwd: row.cwd,
            subagents: row.subagents,
            dot: row.state === 'waiting' ? T.waiting : row.state === 'done' ? T.done : T.running,
            meta:
              row.state === 'waiting'
                ? `${waitingText(row.kind)}${row.tool ? ` · ${row.tool}` : ''}`
                : row.state === 'done'
                  ? tx('done')
                  : tx('running'),
            time: agoText(row.since, now),
          },
          index,
        ),
      )

      const activeIds = new Set(rows.map((r) => r.id))
      const recentOnly = selectRecentOnly(recent, activeIds)

      const recentRows = recentOnly.map((item, index) =>
        rowNode(
          {
            id: item.id,
            title: item.title,
            cwd: item.cwd,
            dot: T.border,
            meta: '',
            time: item.updatedAt ? agoText(item.updatedAt, now) : '',
          },
          index,
        ),
      )

      // 面板几何：横向按剩余宽收敛，纵向靠下时改为向上弹
      const { panelWidth, panelStyle } = computePanelLayout(safePos, viewport)

      const recentDivider = (key: string): React.ReactElement =>
        h(
          'div',
          {
            key,
            style: {
              padding: '8px 10px 4px',
              marginTop: 4,
              borderTop: `1px solid ${T.border}`,
              fontSize: 11,
              lineHeight: '14px',
              color: T.textTertiary,
            },
          },
          tx('recent'),
        )

      const panelBody: React.ReactNode = idle
        ? recentRows.length
          ? [h('div', { key: 'head', style: headStyle }, tx('recent')), ...recentRows]
          : h(
              'div',
              { style: { padding: 12, fontSize: 12, color: T.textTertiary } },
              tx('emptyRecent', { n: RECENT_LIMIT }),
            )
        : [
            h(
              'div',
              { key: 'head', style: headStyle },
              summaryItems.map((it) =>
                h(
                  'span',
                  { key: it.key, style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
                  h('span', {
                    style: { width: 6, height: 6, borderRadius: '50%', background: it.color, flex: '0 0 auto' },
                  }),
                  `${it.n} ${it.text}`,
                ),
              ),
            ),
            ...activeRows,
            hidden > 0
              ? h(
                  'div',
                  { key: 'more', style: { padding: '6px 10px', fontSize: 11, color: T.textTertiary } },
                  tx('moreHidden', { n: hidden }),
                )
              : null,
            recentRows.length ? recentDivider('recent-head') : null,
            ...recentRows,
          ]

      // 面板在显示时，右上角气泡整块让位
      if (panelPresent) return null

      const node = h(
        'div',
        {
          style: {
            position: 'fixed',
            top: safePos.top,
            right: safePos.right,
            zIndex: 45,
            pointerEvents: 'none',
          },
        },
        open
          ? h(
              'div',
              {
                id: PANEL_ID,
                ref: panelRef,
                role: 'dialog',
                tabIndex: -1,
                'aria-label': idle ? tx('recent') : tx('statusBoard'),
                onPointerDown: (e) => e.stopPropagation(),
                style: {
                  position: 'fixed',
                  ...panelStyle,
                  boxSizing: 'border-box',
                  width: panelWidth,
                  overflow: 'auto',
                  padding: 4,
                  borderRadius: 12,
                  border: `1px solid ${T.border}`,
                  background: T.surfaceRaised,
                  boxShadow: '0 10px 30px rgba(0,0,0,0.18)',
                  color: T.text,
                  outline: 'none',
                  pointerEvents: 'auto',
                },
              },
              panelBody,
            )
          : null,
        h(
          'button',
          {
            ref: bubbleRef,
            type: 'button',
            className: 'dsh-sb-btn',
            onClick: () => {
              if (drag.dragged()) return
              setOpen((v) => !v)
            },
            onPointerDown: drag.onPointerDown,
            onPointerMove: drag.onPointerMove,
            onPointerUp: () => {
              drag.finish()
            },
            onPointerCancel: () => {
              drag.finish()
            },
            'aria-haspopup': 'dialog',
            'aria-controls': open ? PANEL_ID : undefined,
            'aria-expanded': open,
            'aria-label': label,
            title: label,
            style: {
              position: 'absolute',
              top: 0,
              right: 0,
              width: BUBBLE,
              height: BUBBLE,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
              border: 'none',
              borderRadius: '50%',
              background: 'transparent',
              color: shownColor,
              cursor: open ? 'pointer' : 'grab',
              touchAction: 'none',
              userSelect: 'none',
              pointerEvents: 'auto',
            },
          },
          level === 'waiting' ? h('span', { className: 'dsh-sb-ring', style: { color: T.waiting } }) : null,
          level === 'running'
            ? h('span', { className: 'dsh-sb-ring dsh-sb-ring-run', style: { color: T.running } })
            : null,
          idle
            ? h(
                'span',
                {
                  'aria-hidden': true,
                  className: 'dsh-sb-idle',
                  style: {
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    boxSizing: 'border-box',
                  },
                },
                h('span', { className: 'dsh-sb-bubble' }),
              )
            : h(
                'span',
                {
                  'aria-hidden': true,
                  className: 'dsh-sb-disc',
                  style: {
                    '--dsh-sb-fill': shownColor,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    fontSize: numSize,
                    fontWeight: 700,
                    lineHeight: 1,
                    letterSpacing: numText.length > 1 ? '-0.02em' : 'normal',
                    fontVariantNumeric: 'tabular-nums',
                    boxShadow: open ? `0 0 0 3px ${T.hover}` : '0 1px 2px rgba(0,0,0,0.16)',
                    transition: 'box-shadow .15s ease',
                    pointerEvents: 'none',
                  },
                },
                numText,
              ),
        ),
      )

      return h(Portal, null, node)
    }

    // uiSession.sessionStatus 是独立声明的成员，必须显式注入才能读
    export const inject = ['slots', 'sessions', 'uiSession', 'uiSession.sessionStatus', 'uiWorkspace', 'locale']

    export function apply(ctx: GlanceClientContext): void {
        try {
          ctx.effect(() => ctx.locale.register(NS, MESSAGES))
          const bound = ctx.locale.bind(NS)
          translate = (key) => bound(key)
        } catch (err) {
          // locale 不可用时保持中文兜底，不影响分栏与气泡
          console.warn('[dsh-glance] locale dictionary unavailable:', err)
        }
        // 挂在整窗浮层上（AppFrame 根层），而不是对话页的 composer dock：
        // 后者只在「已选中会话 + composer 变体」时才渲染，新建会话页会整块消失。
        ctx.slots.inject('shell.overlay', () =>
          ctx.slots.register(
            { name: 'shell.overlay', id: 'session-glance', order: 40 },
            () => h(Board, { ctx }),
          ),
        )

        // 会话面板在时，用自己的分栏承载总览；分栏卸载后气泡自动回来
        ctx.slots.inject('conversation.session.panel.section', () => {
          try {
            const dispose = ctx.slots.register(
              {
                name: 'conversation.session.panel.section',
                id: 'dsh-glance',
                order: 20,
                label: () => tx('title'),
              },
              (owner) => h(SectionPanel, { ctx, ...owner }),
            )
            return dispose
          } catch (err) {
            // 面板版本不接受这个分栏时保持气泡兜底，同时留下可查的线索
            console.warn('[dsh-glance] session panel section unavailable:', err)
            return () => {}
          }
        })
    }
