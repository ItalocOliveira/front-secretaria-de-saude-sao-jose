import type { ComponentType } from "react"
import { BoxesIcon, ListChecksIcon, MicroscopeIcon } from "lucide-react"

import { AgendaIcon, DocumentosIcon } from "@/components/icons/icos-icons"

export const LABORATORY_BASE_PATH = "/laboratorio"

export type LaboratorySection = {
  /** Último segmento da rota: `/laboratorio/<slug>`. */
  slug: string
  title: string
  icon: ComponentType
}

/** Páginas do módulo de laboratório, na ordem em que aparecem no menu lateral. */
export const LABORATORY_SECTIONS: readonly LaboratorySection[] = [
  { slug: "fichas", title: "Fichas", icon: DocumentosIcon },
  { slug: "agenda", title: "Agenda", icon: AgendaIcon },
  { slug: "exames", title: "Catálogo de exames", icon: ListChecksIcon },
  { slug: "estoque", title: "Estoque", icon: BoxesIcon },
  { slug: "equipamentos", title: "Equipamentos", icon: MicroscopeIcon },
]

export const LABORATORY_DEFAULT_PATH = `${LABORATORY_BASE_PATH}/${LABORATORY_SECTIONS[0].slug}`
