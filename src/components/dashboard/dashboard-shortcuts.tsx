import { Link } from "react-router"
import {
  ArrowLeftRightIcon,
  ChartColumnIcon,
  ContactRoundIcon,
  FileSignatureIcon,
  HospitalIcon,
  PlusIcon,
  UserPlusIcon,
} from "lucide-react"

import { UsuariosIcon } from "@/components/icons/icos-icons"
import { canManageHealthAgents, canManageUsers, PATIENT_RECORD_ROLES } from "@/lib/permissions"
import { useSession } from "@/hooks/use-session"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@/components/ui/variants/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const LINKS = [
  { to: "/documents", label: "Novo documento", icon: FileSignatureIcon },
  { to: "/almoxarifado", label: "Entrada/saída", icon: ArrowLeftRightIcon },
  { to: "/relatorios", label: "Relatório", icon: ChartColumnIcon },
] as const

const USERS_LINK = { to: "/usuarios", label: "Usuários", icon: UsuariosIcon } as const
const HEALTH_AGENTS_LINK = { to: "/acs", label: "ACS", icon: ContactRoundIcon } as const
const HEALTH_UNITS_LINK = { to: "/unidades", label: "Unidades de saúde", icon: HospitalIcon } as const
const NEW_PATIENT_LINK = { to: "/pacientes/novo", label: "Novo paciente", icon: UserPlusIcon } as const

/** Atalhos para as ações mais comuns. "Nova APAC" abre o formulário aqui mesmo. */
export function DashboardShortcuts({ onCreateApac }: { onCreateApac: () => void }) {
  const { claims } = useSession()
  // "Usuários", "ACS" e "Unidades" não ficam na sidebar: estes atalhos são o caminho para as telas de cadastro.
  const role = claims?.role
  const links = [
    ...LINKS,
    ...(role !== undefined && canManageUsers(role) ? [USERS_LINK] : []),
    ...(role !== undefined && canManageHealthAgents(role) ? [HEALTH_AGENTS_LINK, HEALTH_UNITS_LINK] : []),
    ...(role !== undefined && PATIENT_RECORD_ROLES.includes(role) ? [NEW_PATIENT_LINK] : []),
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Atalhos</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
        <Button className="justify-start" onClick={onCreateApac}>
          <PlusIcon data-icon="inline-start" />
          Nova APAC
        </Button>
        {links.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            data-slot="button"
            className={buttonVariants({ variant: "outline", className: "justify-start" })}
          >
            <Icon data-icon="inline-start" />
            {label}
          </Link>
        ))}
      </CardContent>
    </Card>
  )
}
