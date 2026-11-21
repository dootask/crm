import { createFileRoute } from '@tanstack/react-router'
import { ok, tokenFrom } from '#/lib/auth'
import { listProjectsWithColumns } from '#/lib/dootask-server'

// GET /apps/crm/api/dootask/projects
// 列出操作人可见的项目及其列表/列，供「创建关联任务」选择。
export const Route = createFileRoute('/api/dootask/projects')({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        // 用请求带的应用令牌直接查主程序，可见范围由主程序按当前用户判定。
        return ok({ items: await listProjectsWithColumns(tokenFrom(request)) })
      },
    },
  },
})
