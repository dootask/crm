import { useEffect, useState } from 'react'
import type * as DooTaskTools from '@dootask/tools'
import {
  getCapsuleReserve,
  setCapsuleBottom,
  setSafeInsets,
} from '#/lib/safe-area'
import { connectBackLayers } from '#/lib/back-intercept'

// @dootask/tools（3.x）适配。SDK 是浏览器侧库，一律动态 import，避免 SSR 阶段触碰 window。

export interface DooTaskUser {
  userid: number
  nickname?: string
  email?: string
  userimg?: string
}

export type DooTaskStatus = 'loading' | 'ready' | 'standalone' | 'error'

export interface DooTaskState {
  status: DooTaskStatus
  user: DooTaskUser | null
}

let hostedPromise: Promise<typeof DooTaskTools | null> | null = null

/** 在 DooTask 里时返回 SDK 模块，否则 null（只握手一次）。 */
export function hostedTools(): Promise<typeof DooTaskTools | null> {
  hostedPromise ??= import('@dootask/tools')
    .then(async (tools) => ((await tools.isHosted()) ? tools : null))
    .catch(() => null)
  return hostedPromise
}

function applyTheme(theme: string): void {
  const dark = theme === 'dark'
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
}

// 移动端安全区域（px，桌面为 0）：写 CSS 变量供布局让位，并镜像给浮层 collisionPadding（见 lib/safe-area）。
function applySafeArea(area: { top: number; bottom: number }): void {
  const top = Math.max(0, Number(area.top) || 0)
  const bottom = Math.max(0, Number(area.bottom) || 0)
  const root = document.documentElement.style
  root.setProperty('--safe-area-top', `${top}px`)
  root.setProperty('--safe-area-bottom', `${bottom}px`)
  setSafeInsets({ top, bottom })
  root.setProperty('--capsule-reserve', `${getCapsuleReserve()}px`)
}

/** 内容和胶囊之间留的距离 */
const CAPSULE_GAP = 12

// 胶囊位置（--capsule-top 含安全区）：顶栏据此和胶囊同一条中线、右边让开（styles.css 的 .app-header-bar），
// 内容左右边距 = 胶囊离右边的距离。没有胶囊（独立打开）时去掉变量，按 styles.css 的默认值排。
function applyCapsule(rect: DooTaskTools.Rect): void {
  const root = document.documentElement.style
  const vars = {
    '--capsule-top': rect.top,
    '--capsule-height': rect.height,
    '--capsule-right': rect.right,
    '--capsule-inset': rect.right + rect.width + CAPSULE_GAP,
  }
  for (const [name, value] of Object.entries(vars)) {
    if (rect.width > 0) root.setProperty(name, `${value}px`)
    else root.removeProperty(name)
  }
  setCapsuleBottom(rect.width > 0 ? rect.top + rect.height : 0)
  root.setProperty('--capsule-reserve', `${getCapsuleReserve()}px`)
}

// 整个应用只握手一次，多个组件共享结果。
let sharedState: DooTaskState = { status: 'loading', user: null }
const subscribers = new Set<(s: DooTaskState) => void>()
let handshake: Promise<void> | null = null

function emit(next: DooTaskState) {
  sharedState = next
  for (const fn of subscribers) fn(next)
}

/**
 * 与主程序握手并取当前用户：
 * - 在 DooTask 里：status=ready；主题、安全区、胶囊位置跟随 DooTask 实时变化。
 * - 直接用浏览器打开：status=standalone。
 */
async function runHandshake(): Promise<void> {
  const tools = await hostedTools()
  if (!tools) {
    emit({ status: 'standalone', user: null })
    return
  }
  try {
    const [user, theme, area, capsule] = await Promise.all([
      tools.getUserInfo(),
      tools.getTheme(),
      tools.getSafeArea(),
      tools.getCapsuleRect(),
    ])
    applyTheme(theme)
    applySafeArea(area)
    applyCapsule(capsule)
    tools.onThemeChange(applyTheme)
    tools.onSafeAreaChange(applySafeArea)
    tools.onCapsuleChange(applyCapsule)
    connectBackLayers(tools)
    emit({ status: 'ready', user })
  } catch {
    emit({ status: 'error', user: null })
  }
}

/** 订阅共享握手状态；首个订阅者触发唯一一次握手。 */
export function useDooTask(): DooTaskState {
  const [state, setState] = useState<DooTaskState>(sharedState)

  useEffect(() => {
    subscribers.add(setState)
    // 挂载时对齐当前共享态（握手可能在本组件挂载前已完成）。
    setState(sharedState)
    handshake ??= runHandshake()
    return () => {
      subscribers.delete(setState)
    }
  }, [])

  return state
}

export type PickUsersResult =
  | { status: 'picked'; ids: Array<number> }
  | { status: 'cancelled' }
  | { status: 'standalone' }

/**
 * 打开 DooTask 选人，返回判别式结果：
 * - picked：选了用户，ids 为所选。
 * - cancelled：关闭/取消选择器，调用方应「不做修改」。
 * - standalone：不在 DooTask 里，调用方应降级为手动输入。
 */
export async function pickUsers(params?: {
  value?: Array<number>
  multiple?: boolean
}): Promise<PickUsersResult> {
  const tools = await hostedTools()
  if (!tools) return { status: 'standalone' }
  try {
    const { users } = await tools.selectUsers({
      selected: params?.value ?? [],
      max: params?.multiple === false ? 1 : undefined,
    })
    if (users.length === 0) return { status: 'cancelled' }
    return { status: 'picked', ids: users }
  } catch {
    return { status: 'cancelled' }
  }
}

/**
 * 下载：url 是服务端签发的短时下载链接（lib/download-link）。
 * 在 DooTask 里交给它下载（各端原生下载），直接用浏览器打开时用临时 <a> 下载。
 */
export async function downloadFile(url: string): Promise<void> {
  const absolute = new URL(url, window.location.href).href
  const tools = await hostedTools()
  if (tools) {
    await tools.download(absolute)
    return
  }
  const a = document.createElement('a')
  a.href = absolute
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** 二次确认对话框，返回是否确认。独立模式回退到 window.confirm。 */
export async function confirmDialog(opts: {
  title: string
  content?: string
  okText?: string
  cancelText?: string
}): Promise<boolean> {
  const tools = await hostedTools()
  if (tools) return tools.dialog.confirm(opts)
  return window.confirm(
    opts.content ? `${opts.title}\n${opts.content}` : opts.title,
  )
}

/** 图片预览：urls 为同一组图片，index 为点击项下标。独立模式回退到新窗口打开当前图。 */
export async function previewImage(
  urls: Array<string>,
  index = 0,
): Promise<void> {
  if (urls.length === 0) return
  const tools = await hostedTools()
  if (tools) await tools.previewImage(urls, index)
  else window.open(urls[index] ?? urls[0], '_blank')
}

export interface DooTaskTaskHit {
  task_id: number
  name: string
  project_name?: string
}

/**
 * 搜索当前用户可见/参与的任务（主程序 api/search/task，已按权限过滤）。
 * - 返回命中列表（最多 ~20 条）。
 * - 独立模式返回 null，调用方据此降级为手动输入任务 ID。
 */
export async function searchDooTaskTasks(
  key: string,
): Promise<Array<DooTaskTaskHit> | null> {
  const tools = await hostedTools()
  if (!tools) return null
  try {
    const data = await tools.request<unknown>('search/task', {
      data: { key, take: 20 },
    })
    const rows: Array<Record<string, unknown>> = Array.isArray(data) ? data : []
    return rows
      .map((r) => ({
        task_id: Number(r.task_id ?? r.id),
        name: String(r.name ?? ''),
        project_name:
          typeof r.project_name === 'string' ? r.project_name : undefined,
      }))
      .filter((t) => Number.isFinite(t.task_id) && t.task_id > 0)
  } catch {
    return []
  }
}

/** 在 DooTask 中打开指定任务。独立模式下忽略。 */
export async function openDooTaskTask(taskId: number): Promise<void> {
  const tools = await hostedTools()
  if (tools) await tools.openTask(taskId)
}

let userCardPromise: Promise<boolean> | null = null
let userCardSupported = false

/** 在 DooTask 里且支持打开用户卡片（只查一次） */
function userCardReady(): Promise<boolean> {
  userCardPromise ??= hostedTools()
    .then((tools) => tools?.isSupported('openUserCard') ?? false)
    .catch(() => false)
    .then((ok) => (userCardSupported = ok))
  return userCardPromise
}

/** 打开 DooTask 的用户卡片（资料、发消息等）；不在 DooTask 里或旧版不支持时不做事。 */
export async function openUserCard(userid: number): Promise<void> {
  if (!(await userCardReady())) return
  try {
    await (await hostedTools())?.openUserCard(userid)
  } catch {
    /* 打不开就算了 */
  }
}

/** 能否打开用户卡片：不能时头像、名字不做成可点 */
export function useUserCard(): boolean {
  const [can, setCan] = useState(userCardSupported)
  useEffect(() => {
    if (!userCardSupported) void userCardReady().then(setCan)
  }, [])
  return can
}
