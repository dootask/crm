import type { AuthUser } from '#/lib/types'
import { verifyUserToken } from '#/lib/dootask-server'

function adminIds(): Array<number> {
  return (process.env.CRM_ADMIN_USER_IDS || '')
    .split(',')
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n))
}

/**
 * 取请求里的应用令牌（`Authorization: Bearer <token>`）。
 * 来源：插件页面经 SDK getAppToken() 取得后带上；`doo app call` / AI 调用由应用商店为当前用户签发后转发。
 */
export function tokenFrom(request: Request): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')
  return m ? m[1] : null
}

/**
 * 解析当前请求用户。
 * - 身份以「令牌反查」为准：凭应用令牌调主程序 `/api/users/info` 反查真实 userid（见 dootask-server.verifyUserToken）。
 * - 管理员 = 配置 CRM_ADMIN_USER_IDS 时仅名单内为管理员；留空时自动回退为 DooTask 系统管理员（identity 含 admin）。
 * - 无有效令牌：生产环境一律匿名（userId=0、非管理员、无归属，看不到任何数据）；
 *   仅本地开发（非 production）回退到管理员名单首个用户（未配置则种子用户 1），便于离线查看。
 */
export async function resolveUser(request: Request): Promise<AuthUser> {
  const admins = adminIds()
  const verified = await verifyUserToken(tokenFrom(request))
  if (verified) {
    return {
      userId: verified.userid,
      isAdmin:
        admins.length > 0
          ? admins.includes(verified.userid)
          : verified.identity.includes('admin'),
    }
  }
  if (process.env.NODE_ENV !== 'production') {
    const fallback = admins[0] ?? 1
    return { userId: fallback, isAdmin: true }
  }
  return { userId: 0, isAdmin: false }
}

/** 是否可访问/修改某条归属 ownerId 的数据。 */
export function canAccess(user: AuthUser, ownerId: number): boolean {
  return user.isAdmin || user.userId === ownerId
}

/**
 * 列表归属过滤：管理员看全部；普通用户只看自己负责的。
 * 返回可直接拼进 WHERE 的片段（不含 WHERE 关键字）与参数。
 */
export function ownerScope(
  user: AuthUser,
  column = 'owner_id',
): { clause: string; params: Array<number> } {
  if (user.isAdmin) return { clause: '1=1', params: [] }
  return { clause: `${column} = ?`, params: [user.userId] }
}

// ---- 响应助手 ----
export const ok = (data: unknown, init?: ResponseInit) =>
  Response.json({ data }, init)
export const created = (data: unknown) => Response.json({ data }, { status: 201 })
export const badRequest = (error: string) =>
  Response.json({ error }, { status: 400 })
export const forbidden = (error = 'forbidden') =>
  Response.json({ error }, { status: 403 })
export const notFound = (error = 'not found') =>
  Response.json({ error }, { status: 404 })

/** 安全解析 JSON body，失败返回 null。 */
export async function readJson<T = Record<string, unknown>>(
  request: Request,
): Promise<T | null> {
  try {
    return (await request.json()) as T
  } catch {
    return null
  }
}
