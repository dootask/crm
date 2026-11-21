import { createFileRoute } from '@tanstack/react-router'
import { forbidden, notFound, ok, resolveUser } from '#/lib/auth'
import { deleteBackup, resolveBackupPath, restoreBackup } from '#/lib/backup'
import { createDownloadLink } from '#/lib/download-link'

// GET    /apps/crm/api/admin/backups/$name  下载备份文件：返回 60 秒有效的下载链接（见 lib/download-link）
// POST   /apps/crm/api/admin/backups/$name  用该备份还原数据库
// DELETE /apps/crm/api/admin/backups/$name  删除该备份
export const Route = createFileRoute('/api/admin/backups/$name')({
  server: {
    handlers: {
      GET: async ({
        request,
        params,
      }: {
        request: Request
        params: { name: string }
      }) => {
        const user = await resolveUser(request)
        if (!user.isAdmin) return forbidden()
        const full = resolveBackupPath(params.name)
        if (!full) return notFound('备份不存在')
        const url = createDownloadLink({
          path: full,
          name: params.name,
          contentType: params.name.endsWith('.zip')
            ? 'application/zip'
            : 'application/octet-stream',
        })
        return ok({ url })
      },

      POST: async ({
        request,
        params,
      }: {
        request: Request
        params: { name: string }
      }) => {
        const user = await resolveUser(request)
        if (!user.isAdmin) return forbidden()
        if (!restoreBackup(params.name)) return notFound('备份不存在')
        return ok({ restored: true })
      },

      DELETE: async ({
        request,
        params,
      }: {
        request: Request
        params: { name: string }
      }) => {
        const user = await resolveUser(request)
        if (!user.isAdmin) return forbidden()
        if (!deleteBackup(params.name)) return notFound('备份不存在')
        return ok({ deleted: true })
      },
    },
  },
})
