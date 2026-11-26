import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { api, ApiError } from '#/lib/api'
import type { Customer, CustomerStatus } from '#/lib/types'
import { useCustomerStatusOptions } from '#/lib/use-options'
import { formatDate, isOverdue, plainExcerpt } from '#/lib/format'
import { useUsers } from '#/lib/use-users'
import { useDraft } from '#/lib/draft'
import { pickUsers } from '#/lib/dootask'
import { messageError } from '#/lib/message'
import { linkPendingTasks } from '#/components/detail/task-picker-dialog.tsx'
import type { TaskSelection } from '#/components/detail/task-picker-dialog.tsx'
import { PendingTaskLinks } from '#/components/detail/pending-task-links.tsx'
import { useActivate } from '#/components/keep-alive'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { DatePicker } from '#/components/ui/date-picker.tsx'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/dialog.tsx'
import { Field } from '#/components/ui/form-field.tsx'
import {
  CustomerStatusBadge,
  ToneBadge,
  ToneDot,
} from '#/components/ui/badge.tsx'
import type { Tone } from '#/components/ui/badge.tsx'
import {
  DraftNotice,
  EmptyState,
  ErrorBar,
  ListSkeleton,
  PageHeader,
} from '#/components/ui/misc'
import { UserChip } from '#/components/ui/user-chip'
import { Pager, DEFAULT_PAGE_SIZE } from '#/components/ui/pager.tsx'
import { ViewToggle } from '#/components/ui/view-toggle.tsx'
import type { ListView } from '#/components/ui/view-toggle.tsx'
import { usePersistentState } from '#/lib/use-persistent'

function splitTags(tags: string | null): Array<string> {
  if (!tags) return []
  return tags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
}

export function CustomersView({ active }: { active: boolean }) {
  const [list, setList] = useState<Array<Customer>>([])
  const [total, setTotal] = useState(0)
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [status, setStatus] = useState<string>('all')
  const [page, setPage] = usePersistentState('crm.customers.page', 1)
  const [pageSize, setPageSize] = usePersistentState(
    'crm.customers.pageSize',
    DEFAULT_PAGE_SIZE,
  )
  const [view, setView] = usePersistentState<ListView>(
    'crm.customers.view',
    'simple',
  )
  const [createOpen, setCreateOpen] = useState(false)
  const statusOptions = useCustomerStatusOptions()

  // 最新查询条件 ref，供 reloadList / 保活刷新读取，避免闭包过期。
  const debouncedRef = useRef(debounced)
  debouncedRef.current = debounced
  const statusRef = useRef(status)
  statusRef.current = status
  const pageRef = useRef(page)
  pageRef.current = page
  const pageSizeRef = useRef(pageSize)
  pageSizeRef.current = pageSize

  async function reloadList() {
    setError(null)
    try {
      const params = new URLSearchParams()
      if (debouncedRef.current) params.set('search', debouncedRef.current)
      if (statusRef.current !== 'all') params.set('status', statusRef.current)
      params.set('page', String(pageRef.current))
      params.set('pageSize', String(pageSizeRef.current))
      // 始终带回最近一条跟进，「详细」视图直接渲染，切换无需重新请求。
      params.set('detail', '1')
      // 带回按状态分组的数量，供筛选下拉显示。
      params.set('counts', '1')
      const res = await api<{
        items: Array<Customer>
        total: number
        statusCounts?: Record<string, number>
      }>(`/customers?${params.toString()}`)
      setList(res.items)
      setTotal(res.total)
      setStatusCounts(res.statusCounts ?? {})
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }

  // 搜索输入防抖 250ms。
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250)
    return () => clearTimeout(t)
  }, [search])

  // 查询条件或页码变化时加载（含首次挂载）。
  useEffect(() => {
    reloadList()
  }, [debounced, status, page, pageSize])

  // 切回本视图时后台刷新当前页。
  useActivate(active, reloadList)

  // 筛选 / 每页条数变化回到第 1 页（在事件里重置，避免与查询 effect 级联）。
  function changeSearch(v: string) {
    setSearch(v)
    setPage(1)
  }
  function changeStatus(v: string) {
    setStatus(v)
    setPage(1)
  }
  function changePageSize(n: number) {
    setPageSize(n)
    setPage(1)
  }

  const userOf = useUsers(list.map((c) => c.owner_id))

  return (
    <div>
      <PageHeader
        title="客户"
        action={
          <CreateCustomerDialog
            open={createOpen}
            onOpenChange={setCreateOpen}
            onCreated={() => {
              setCreateOpen(false)
              reloadList()
            }}
          />
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          value={search}
          onChange={(e) => changeSearch(e.target.value)}
          placeholder="搜索客户名称 / 公司…"
          className="w-full sm:max-w-xs"
        />
        <Select value={status} onValueChange={changeStatus}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="状态" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              全部状态 ({Object.values(statusCounts).reduce((a, b) => a + b, 0)}
              )
            </SelectItem>
            {statusOptions.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                <ToneDot tone={o.tone as Tone} />
                {o.label} ({statusCounts[o.value] ?? 0})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <ViewToggle value={view} onChange={setView} />
      </div>

      {error && <ErrorBar message={error} />}

      {loading ? (
        <div className="rounded-2xl bg-card p-1.5">
          <ListSkeleton divided />
        </div>
      ) : list.length === 0 ? (
        <EmptyState title="暂无客户" hint="点击右上角「新建客户」开始录入" />
      ) : (
        <>
          <ul className="list-divided rounded-2xl bg-card p-1.5">
            {list.map((c) => {
              const overdue = isOverdue(c.next_follow_at)
              const tags = splitTags(c.tags)
              return (
                <li key={c.id}>
                  <Link
                    to="/customers/$id"
                    params={{ id: String(c.id) }}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-3 py-3 transition-colors outline-none hover:bg-fill focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <span className="min-w-32 flex-1 text-[15px] font-medium">
                      {c.name}
                    </span>
                    {c.company && (
                      <span className="text-sm text-muted-foreground">
                        {c.company}
                      </span>
                    )}
                    <CustomerStatusBadge status={c.status} />
                    <UserChip
                      user={userOf(c.owner_id)}
                      className="text-xs text-muted-foreground"
                    />
                    <span
                      className={
                        overdue
                          ? 'text-xs font-medium text-danger-text'
                          : 'text-xs text-muted-foreground'
                      }
                    >
                      下次跟进：{formatDate(c.next_follow_at)}
                    </span>
                    {tags.length > 0 && (
                      <span className="flex flex-wrap gap-1">
                        {tags.map((t) => (
                          <ToneBadge key={t} tone="violet">
                            {t}
                          </ToneBadge>
                        ))}
                      </span>
                    )}
                    {view === 'detailed' && (
                      <span className="w-full truncate text-xs text-muted-foreground">
                        {c.last_follow_content
                          ? `最近跟进：${plainExcerpt(c.last_follow_content)}（${formatDate(c.last_follow_at ?? null)}）`
                          : '最近跟进：暂无'}
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
          <Pager
            total={total}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={changePageSize}
          />
        </>
      )}
    </div>
  )
}

interface CustomerForm {
  name: string
  company: string
  status: CustomerStatus
  source: string
  tags: string
  note: string
  /** null = 默认当前用户；0 = 独立模式手动输入 ID */
  ownerId: number | null
  nextFollowAt?: string
  pendingTasks: Array<TaskSelection>
}

function CreateCustomerDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onCreated: () => void
}) {
  const statusOptions = useCustomerStatusOptions()
  const pristine: CustomerForm = {
    name: '',
    company: '',
    status: statusOptions[0]?.value ?? 'lead',
    source: '',
    tags: '',
    note: '',
    ownerId: null,
    pendingTasks: [],
  }
  const [form, setForm] = useState(pristine)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const patch = (part: Partial<CustomerForm>) =>
    setForm((f) => ({ ...f, ...part }))
  const { name, company, status, source, tags, note, ownerId } = form

  const userOf = useUsers(ownerId != null && ownerId > 0 ? [ownerId] : [])

  // 打开时先回到空表单，再由草稿填回上次没提交的内容（草稿的读取在这之后）
  useEffect(() => {
    if (!open) return
    setForm(pristine)
    setError(null)
    setSubmitting(false)
    // 仅在对话框开关时重置；默认状态取打开当下的值，不随其变化重跑。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const draft = useDraft(
    open ? 'customer:new' : null,
    form,
    pristine,
    (saved) => setForm({ ...pristine, ...saved }),
  )

  async function pickOwner() {
    const res = await pickUsers({ multiple: false })
    if (res.status === 'picked') {
      patch({ ownerId: res.ids[0] })
    } else if (res.status === 'standalone') {
      // 独立模式降级为内联数字输入：用 0 触发输入态。
      patch({ ownerId: 0 })
    }
    // cancelled：不处理
  }

  async function submit() {
    if (!name.trim()) {
      setError('请填写客户名')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const customer = await api<Customer>('/customers', {
        method: 'POST',
        json: {
          name: name.trim(),
          company: company.trim() || null,
          status,
          source: source.trim() || null,
          tags: tags.trim() || null,
          note: note.trim() || null,
          // 默认不选 = 不传 owner_id（后端回退当前用户）。
          owner_id: ownerId && ownerId > 0 ? ownerId : undefined,
          next_follow_at: form.nextFollowAt || undefined,
        },
      })
      draft.discard()
      // 客户已建好，逐条补关联任务；个别失败不回滚客户，仅提示。
      const failed = await linkPendingTasks(
        'customer',
        customer.id,
        form.pendingTasks,
      )
      if (failed.length)
        messageError(
          `客户已创建，但 ${failed.length} 个任务关联失败：${failed[0]}`,
        )
      onCreated()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '创建失败')
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          新建客户
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>新建客户</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {draft.restored && <DraftNotice onClear={() => setForm(pristine)} />}
          <Field label="客户名 *">
            <Input
              value={name}
              onChange={(e) => patch({ name: e.target.value })}
              autoFocus
            />
          </Field>
          <Field label="公司">
            <Input
              value={company}
              onChange={(e) => patch({ company: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="状态">
              <Select
                value={status}
                onValueChange={(v) => patch({ status: v })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      <ToneDot tone={o.tone as Tone} />
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="来源">
              <Input
                value={source}
                onChange={(e) => patch({ source: e.target.value })}
              />
            </Field>
          </div>
          <Field label="标签（逗号分隔）">
            <Input
              value={tags}
              onChange={(e) => patch({ tags: e.target.value })}
            />
          </Field>
          <Field label="负责人">
            {ownerId === 0 ? (
              <Input
                type="number"
                placeholder="负责人用户 ID（留空=当前用户）"
                onChange={(e) => {
                  const n = Number(e.target.value)
                  patch({ ownerId: Number.isFinite(n) && n > 0 ? n : 0 })
                }}
              />
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={pickOwner}
                >
                  选择负责人
                </Button>
                <span className="text-sm text-muted-foreground">
                  {ownerId == null ? '默认当前用户' : userOf(ownerId).nickname}
                </span>
                {ownerId != null && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => patch({ ownerId: null })}
                  >
                    清除
                  </Button>
                )}
              </div>
            )}
          </Field>
          <Field label="下次跟进时间">
            <DatePicker
              value={form.nextFollowAt}
              onChange={(v) => patch({ nextFollowAt: v })}
              placeholder="下次跟进时间"
            />
          </Field>
          <Field label="备注">
            <Textarea
              value={note}
              onChange={(e) => patch({ note: e.target.value })}
            />
          </Field>
          <Field label="关联任务（可选）">
            <PendingTaskLinks
              value={form.pendingTasks}
              onChange={(v) => patch({ pendingTasks: v })}
              defaultName={name.trim() || undefined}
            />
          </Field>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? '提交中…' : '创建'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
