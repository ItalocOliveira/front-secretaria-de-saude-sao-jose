import type { ComponentProps } from "react"

import { initialsOf } from "@/lib/profile"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

/**
 * Foto do usuário (`avatarUrl` = link de 1 h do R2) ou, sem foto / com o link vencido, as iniciais do nome.
 * `fallback` troca as iniciais (o menu usa a letra do cargo enquanto o nome não chega).
 */
export function UserAvatar({
  name,
  src,
  fallback,
  ...props
}: { name: string; src?: string | null; fallback?: string } & ComponentProps<typeof Avatar>) {
  return (
    <Avatar {...props}>
      {src === null || src === undefined ? null : <AvatarImage src={src} alt="" />}
      <AvatarFallback>{fallback ?? initialsOf(name)}</AvatarFallback>
    </Avatar>
  )
}
