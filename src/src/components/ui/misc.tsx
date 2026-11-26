import type { ReactNode } from 'react'
import { AlertCircle, History } from 'lucide-react'
import { Alert, AlertDescription } from '#/components/ui/alert'
import { Skeleton } from '#/components/ui/skeleton'
import { cn } from '#/lib/utils'

export function PageHeader({
  title,
  description,
  action,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {description && (
          <p className="mt-0.5 text-sm text-text-3">{description}</p>
        )}
      </div>
      {action}
    </div>
  )
}

export function Bone({ className }: { className?: string }) {
  return <Skeleton className={className} />
}

/** 加载中的容器：放骨架色块（不传时三条行骨架），读屏只读一次「加载中」 */
export function Loading({
  className,
  children,
}: {
  className?: string
  children?: ReactNode
}) {
  return (
    <div className={className} aria-busy="true" aria-label="加载中">
      {children ?? (
        <div className="space-y-2">
          <Bone className="h-10 w-full rounded-lg" />
          <Bone className="h-10 w-full rounded-lg" />
          <Bone className="h-10 w-full rounded-lg" />
        </div>
      )}
    </div>
  )
}

/** 列表骨架：rows 行，每行标题 + 一行说明，和真列表行同高 */
export function ListSkeleton({
  rows = 6,
  divided = false,
}: {
  rows?: number
  /** 行间有分割线（客户 / 商机列表、仪表盘待跟进） */
  divided?: boolean
}) {
  return (
    <Loading className={divided ? 'list-divided' : 'space-y-1'}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2 px-3 py-3">
          <Bone className="h-4 w-48 max-w-2/3" />
          <Bone className="h-3 w-72 max-w-full" />
        </div>
      ))}
    </Loading>
  )
}

/** 详情页骨架：标题行 + 信息卡（几格字段）+ 一张列表卡，和真页面的块大致对齐 */
export function DetailSkeleton() {
  return (
    <Loading className="space-y-5">
      <div className="flex items-center gap-3">
        <Bone className="h-7 w-48" />
        <Bone className="h-5 w-14 rounded-full" />
      </div>
      <div className="space-y-5 rounded-2xl bg-card p-5">
        <Bone className="h-5 w-24" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="space-y-2">
              <Bone className="h-3 w-16" />
              <Bone className="h-4 w-28" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-4 rounded-2xl bg-card p-5">
        <Bone className="h-5 w-24" />
        <Bone className="h-10 w-full rounded-lg" />
        <Bone className="h-10 w-full rounded-lg" />
      </div>
    </Loading>
  )
}

export function ErrorBar({
  message,
  className,
}: {
  message: string
  className?: string
}) {
  return (
    <Alert variant="destructive" className={cn('mb-4', className)}>
      <AlertCircle />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}

/** 表单填回了上次没提交的内容时显示，「清空」回到初始值 */
export function DraftNotice({ onClear }: { onClear: () => void }) {
  return (
    <p role="status" className="flex items-center gap-1.5 text-xs text-text-3">
      <History className="size-3.5 shrink-0" />
      已恢复上次没提交的内容
      <span aria-hidden>·</span>
      <button
        type="button"
        onClick={onClear}
        className="rounded text-primary-text outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        清空
      </button>
    </p>
  )
}

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string
  hint?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-block py-12 text-center">
      <p className="text-sm font-medium text-text-2">{title}</p>
      {hint && <p className="text-xs text-text-4">{hint}</p>}
      {action}
    </div>
  )
}
