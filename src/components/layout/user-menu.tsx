import { useNavigate } from "react-router"
import { ChevronDownIcon, HistoryIcon, LogOutIcon, MonitorIcon, MoonIcon, SunIcon, UserRoundIcon } from "lucide-react"

import { USER_ROLE_LABEL } from "@/lib/apac"
import { firstName } from "@/lib/names"
import { useAuthenticatedUser, useSignOut } from "@/hooks/use-auth"
import { useSession } from "@/hooks/use-session"
import { UserAvatar } from "@/components/user-avatar"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

const THEME_OPTIONS = [
  { value: "light", label: "Claro", icon: SunIcon },
  { value: "dark", label: "Escuro", icon: MoonIcon },
  { value: "system", label: "Sistema", icon: MonitorIcon },
] as const

export function UserMenu() {
  const navigate = useNavigate()
  const signOut = useSignOut()
  const { theme, setTheme } = useTheme()
  const { claims } = useSession()

  const { data: me } = useAuthenticatedUser()

  // O JWT não traz o nome: ele vem do `GET /auth/me` (com a foto). Enquanto não chega — ou numa API
  // antiga sem o campo —, o cargo é a identidade exibível; o CPF é dado sensível e não entra na tela.
  const roleLabel = claims === null ? "Sessão" : USER_ROLE_LABEL[claims.role]
  const displayName = me?.name === undefined ? roleLabel : firstName(me.name)

  const handleSignOut = () => {
    signOut()
    navigate("/login", { replace: true })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="lg" className="gap-2 px-1.5">
            <UserAvatar
              className="size-7"
              name={me?.name ?? ""}
              src={me?.avatarUrl}
              fallback={me?.name === undefined ? roleLabel.charAt(0) : undefined}
            />
            <span className="hidden flex-col items-start gap-0.5 leading-none sm:flex">
              <span className="text-sm font-medium">{displayName}</span>
              <span className="text-xs text-muted-foreground">
                {me?.name === undefined ? "Sessão ativa" : roleLabel}
              </span>
            </span>
            <ChevronDownIcon data-icon="inline-end" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-56">
        {/* `DropdownMenuLabel` é o `Menu.GroupLabel` do Base UI: sem um `Group`/`RadioGroup` ao redor,
            ele lança em runtime. Todo label precisa viver dentro do grupo que ele nomeia. */}
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="flex flex-col gap-0.5">
              <span>{displayName}</span>
              <span className="text-xs font-normal text-muted-foreground">O token expira em até 1 hora</span>
            </span>
          </DropdownMenuLabel>
          <DropdownMenuItem onClick={() => navigate("/perfil")}>
            <UserRoundIcon />
            Meu perfil
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate("/perfil/atividade")}>
            <HistoryIcon />
            Minha atividade
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as typeof theme)}>
          <DropdownMenuLabel>Tema</DropdownMenuLabel>
          {THEME_OPTIONS.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              <option.icon />
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
            <LogOutIcon />
            Sair
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
