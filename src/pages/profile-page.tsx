import { Link, useMatch } from "react-router"

import { useAuthenticatedUser } from "@/hooks/use-auth"
import { BrandLoader } from "@/components/brand-loader"
import { AppHeader } from "@/components/layout/app-header"
import { ProfileActivityCard } from "@/components/profile/profile-activity-card"
import { ProfileDetailsCard } from "@/components/profile/profile-details-card"
import { ProfilePasswordCard } from "@/components/profile/profile-password-card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { buttonVariants } from "@/components/ui/variants/button"
import { cn } from "@/lib/utils"

const TABS = [
  { to: "/perfil", label: "Meu perfil" },
  { to: "/perfil/atividade", label: "Minha atividade" },
] as const

/**
 * Perfil do próprio usuário (qualquer cargo): dados, senha e "Minha atividade". Não tem item na sidebar — o
 * acesso é pelo menu do canto superior direito (`UserMenu`). As duas abas são rotas (`/perfil` e
 * `/perfil/atividade`), então o menu leva direto a cada uma.
 */
export function ProfilePage() {
  const onActivity = useMatch("/perfil/atividade") !== null
  const { data: me, isPending, error } = useAuthenticatedUser()

  return (
    <>
      <AppHeader section="Perfil" page={onActivity ? "Minha atividade" : "Meu perfil"} />

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">Perfil</h1>
          <p className="text-muted-foreground">Seus dados de acesso, sua senha e o que você fez no sistema.</p>
        </div>

        <nav aria-label="Seções do perfil" className="flex gap-2">
          {TABS.map((tab) => {
            const active = (tab.to === "/perfil/atividade") === onActivity
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={active ? "page" : undefined}
                className={cn(buttonVariants({ variant: active ? "secondary" : "ghost", size: "sm" }))}
              >
                {tab.label}
              </Link>
            )
          })}
        </nav>

        {onActivity ? (
          <ProfileActivityCard />
        ) : error !== null && me === undefined ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível carregar o perfil</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        ) : isPending || me === undefined ? (
          <BrandLoader label="Carregando perfil…" />
        ) : (
          <>
            <ProfileDetailsCard key={me.name} me={me} />
            <ProfilePasswordCard />
          </>
        )}
      </div>
    </>
  )
}
