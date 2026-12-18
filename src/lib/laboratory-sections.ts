import type { ComponentType } from "react"
import { BoxesIcon, ListChecksIcon, MicroscopeIcon } from "lucide-react"

import type { UserRole } from "@/lib/apac"
import { LABORATORY_CONFIG_ROLES, LABORATORY_STOCK_ROLES } from "@/lib/permissions"
import { AgendaIcon, DocumentosIcon } from "@/components/icons/icos-icons"

export const LABORATORY_BASE_PATH = "/laboratorio"

export type LaboratorySection = {
  /** Último segmento da rota: `/laboratorio/<slug>`. */
  slug: string
  title: string
  icon: ComponentType
  /** Ausente = qualquer cargo do módulo. Esconde a página do menu e guarda a rota. */
  roles?: readonly UserRole[]
}

/** Páginas do módulo de laboratório, na ordem em que aparecem no menu lateral. */
export const LABORATORY_SECTIONS: readonly LaboratorySection[] = [
  { slug: "fichas", title: "Fichas", icon: DocumentosIcon },
  { slug: "agenda", title: "Agenda", icon: AgendaIcon },
  { slug: "exames", title: "Catálogo de exames", icon: ListChecksIcon, roles: LABORATORY_CONFIG_ROLES },
  { slug: "estoque", title: "Estoque", icon: BoxesIcon, roles: LABORATORY_STOCK_ROLES },
  { slug: "equipamentos", title: "Equipamentos", icon: MicroscopeIcon, roles: LABORATORY_STOCK_ROLES },
]

export const LABORATORY_DEFAULT_PATH = `${LABORATORY_BASE_PATH}/${LABORATORY_SECTIONS[0].slug}`
