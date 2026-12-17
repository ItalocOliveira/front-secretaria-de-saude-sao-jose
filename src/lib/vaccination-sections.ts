import type { ComponentType } from "react"
import { AgendaIcon, CalendarioIcon, CriancasIcon, ProfissionaisIcon } from "@/components/icons/icos-icons"

export const VACCINATION_BASE_PATH = "/vacinacao"

export type VaccinationSection = {
  /** Último segmento da rota: `/vacinacao/<slug>`. */
  slug: string
  title: string
  icon: ComponentType
}

/** Páginas do módulo de vacinação, na ordem em que aparecem no menu lateral. */
export const VACCINATION_SECTIONS: readonly VaccinationSection[] = [
  { slug: "criancas", title: "Crianças", icon: CriancasIcon },
  { slug: "agenda", title: "Agenda", icon: AgendaIcon },
  { slug: "profissionais", title: "Profissionais", icon: ProfissionaisIcon },
  { slug: "calendario", title: "Calendário", icon: CalendarioIcon },
]

export const VACCINATION_DEFAULT_PATH = `${VACCINATION_BASE_PATH}/${VACCINATION_SECTIONS[0].slug}`
