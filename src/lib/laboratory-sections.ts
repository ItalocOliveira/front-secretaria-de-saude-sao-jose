import type { ComponentType } from "react"

import type { UserRole } from "@/lib/apac"
import { LABORATORY_STOCK_ROLES, LABORATORY_CONFIG_ROLES } from "@/lib/permissions"
import { AgendamentosIcon, AlmoxarifadoIcon, FichasIcon, ResultadosIcon } from "@/components/icons/icos-icons"

export const LABORATORY_BASE_PATH = "/laboratorio"

export type LaboratorySection = {
  /** Último segmento da rota: `/laboratorio/<slug>`. */
  slug: string
  title: string
  /** Subtítulo da página. */
  description: string
  icon: ComponentType
  /** Ausente = qualquer cargo do módulo. Esconde a página do menu e guarda a rota. */
  roles?: readonly UserRole[]
  /** Página alcançada por botão dentro de outra: não aparece no menu lateral. */
  hidden?: boolean
  /** Slug da página do menu que fica marcada enquanto esta está aberta. */
  parent?: string
}

/** Páginas do módulo de laboratório, na ordem em que aparecem no menu lateral. */
export const LABORATORY_SECTIONS: readonly LaboratorySection[] = [
  {
    slug: "fichas",
    title: "Fichas",
    description: "Cadastre pedidos e consulte os exames solicitados em cada atendimento.",
    icon: FichasIcon,
  },
  {
    slug: "agendamentos",
    title: "Agendamentos",
    description: "Consulte horários, vagas e visitas domiciliares no horário de Brasília.",
    icon: AgendamentosIcon,
  },
  {
    slug: "resultados",
    title: "Resultados de exames",
    description: "Acompanhe os exames e consulte o histórico de versões dos laudos.",
    icon: ResultadosIcon,
  },
  {
    slug: "almoxarifado",
    title: "Almoxarifado",
    description: "Controle os insumos, lotes e equipamentos do laboratório.",
    icon: AlmoxarifadoIcon,
    roles: LABORATORY_STOCK_ROLES,
  },
  {
    slug: "catalogo",
    title: "Catálogo",
    description: "Gerencie os exames disponíveis para novos pedidos no município.",
    icon: FichasIcon,
    roles: LABORATORY_CONFIG_ROLES,
    hidden: true,
    parent: "fichas",
  },
]

export const LABORATORY_DEFAULT_PATH = `${LABORATORY_BASE_PATH}/${LABORATORY_SECTIONS[0].slug}`
