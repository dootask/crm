import { Avatar, AvatarFallback, AvatarImage } from '#/components/ui/avatar'
import { openUserCard, useUserCard } from '#/lib/dootask'
import { cn } from '#/lib/utils'
import type { UserLite } from '#/lib/types'

/** 取昵称首字作头像占位 */
function initial(nickname: string): string {
  return nickname.trim().slice(0, 1) || '?'
}

/**
 * 头像 + 昵称。在 DooTask 里点开用户卡片（资料、发消息）；
 * 不冒泡，放在可点的列表行里也不会触发行点击。
 */
export function UserChip({
  user,
  className,
}: {
  user: UserLite
  className?: string
}) {
  const card = useUserCard()
  const content = (
    <>
      <Avatar size="sm" className="size-5">
        {user.avatar ? (
          <AvatarImage src={user.avatar} alt={user.nickname} />
        ) : null}
        <AvatarFallback className="text-[10px]">
          {initial(user.nickname)}
        </AvatarFallback>
      </Avatar>
      <span className="truncate">{user.nickname}</span>
    </>
  )
  if (!card)
    return (
      <span
        className={cn('inline-flex min-w-0 items-center gap-1.5', className)}
      >
        {content}
      </span>
    )
  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void openUserCard(user.userid)
      }}
      className={cn(
        'inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md text-left outline-none hover:opacity-80 focus-visible:ring-[3px] focus-visible:ring-ring/50',
        className,
      )}
    >
      {content}
    </button>
  )
}
