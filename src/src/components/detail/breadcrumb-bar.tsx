import { Fragment } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useBackLayer } from '#/lib/back-intercept'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '#/components/ui/breadcrumb.tsx'

export interface Crumb {
  label: string
  to?: string
  params?: Record<string, string>
}

/**
 * 详情页内容区左上角的统一面包屑。最后一项作为当前页（不可点）。
 * 子页面都带面包屑，顺带接管原生返回：返回键、侧滑回到上一级，电脑上按 Esc 不退页面。
 */
export function BreadcrumbBar({ items }: { items: Array<Crumb> }) {
  const navigate = useNavigate()
  const parent = items
    .slice(0, -1)
    .reverse()
    .find((c) => c.to)
  useBackLayer(
    !!parent,
    () => {
      if (parent?.to) void navigate({ to: parent.to, params: parent.params })
    },
    { escape: false },
  )
  return (
    <Breadcrumb className="mb-3">
      <BreadcrumbList>
        {items.map((c, i) => {
          const last = i === items.length - 1
          return (
            <Fragment key={i}>
              <BreadcrumbItem>
                {last || !c.to ? (
                  <BreadcrumbPage>{c.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link to={c.to} params={c.params}>
                      {c.label}
                    </Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {!last && <BreadcrumbSeparator />}
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
