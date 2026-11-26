import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { LayoutDashboard, Users, Target, ShieldCheck } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '#/components/ui/avatar.tsx'
import { cn } from '#/lib/utils.ts'
import { segmentClass, segmentListClass } from '#/components/ui/controls'
import { useDooTask } from '#/lib/dootask'
import type { DooTaskUser } from '#/lib/dootask'
import { api } from '#/lib/api'
import type { AuthUser } from '#/lib/types'
import { OptionsProvider } from '#/lib/use-options'

const NAV = [
  {
    to: '/',
    label: '仪表盘',
    icon: LayoutDashboard,
    exact: true,
    admin: false,
  },
  { to: '/customers', label: '客户', icon: Users, exact: false, admin: false },
  {
    to: '/opportunities',
    label: '商机',
    icon: Target,
    exact: false,
    admin: false,
  },
  { to: '/admin', label: '管理', icon: ShieldCheck, exact: false, admin: true },
] as const

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, status } = useDooTask()
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    // 握手完成（微前端 ready 或独立模式）后才带得上身份头，再查是否管理员。
    if (status !== 'ready' && status !== 'standalone') return
    let cancelled = false
    api<AuthUser>('/me')
      .then((me) => {
        if (!cancelled) setIsAdmin(me.isAdmin)
      })
      .catch(() => {
        /* 查询失败按非管理员处理 */
      })
    return () => {
      cancelled = true
    }
  }, [status])

  return (
    <OptionsProvider>
      <div className="min-h-screen">
        {/* 顶栏和胶囊同一条中线，上下留白相等；左右边距跟着胶囊走（styles.css 的 .app-header-bar）。 */}
        <header className="sticky top-0 z-40 bg-canvas pt-[var(--capsule-top)] pb-[calc(var(--capsule-top)_-_var(--safe-area-top))]">
          <div className="app-header-bar mx-auto flex min-h-[var(--capsule-height)] max-w-5xl items-center gap-3 max-sm:gap-2">
            <UserAvatar user={user} />
            <nav className={cn(segmentListClass, 'min-w-0')}>
              {NAV.filter((n) => !n.admin || isAdmin).map(
                ({ to, label, icon: Icon, exact }) => (
                  <Link
                    key={to}
                    to={to}
                    activeOptions={{ exact }}
                    className={cn(segmentClass(false), 'gap-1.5 max-sm:px-3')}
                    activeProps={{ className: segmentClass(true) }}
                  >
                    {/* 手机端只显示文字，隐藏图标 */}
                    <Icon className="size-4 max-sm:hidden" />
                    {label}
                  </Link>
                ),
              )}
            </nav>
          </div>
        </header>
        {/* 正文底部让出安全区，避免最底内容被 Home 指示条遮挡（详情页也走此 main）。 */}
        <main className="mx-auto max-w-5xl px-[var(--capsule-right)] pt-2 pb-[calc(1.5rem+var(--safe-area-bottom))]">
          {children}
        </main>
      </div>
    </OptionsProvider>
  )
}

function UserAvatar({ user }: { user: DooTaskUser | null }) {
  const img = user?.userimg || undefined
  const nickname = user?.nickname || (user ? `用户#${user.userid}` : '')
  const initial = nickname ? nickname.slice(0, 1).toUpperCase() : 'U'
  return (
    <Avatar className="size-8">
      {img && <AvatarImage src={img} alt={nickname} />}
      <AvatarFallback className="bg-primary-soft text-xs text-primary-text">
        {initial}
      </AvatarFallback>
    </Avatar>
  )
}
