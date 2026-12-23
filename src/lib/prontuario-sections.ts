import type { ComponentType } from "react"

import { AgendaIcon, AgendamentosIcon, ResultadosIcon } from "@/components/icons/icos-icons"

export const PRONTUARIO_BASE_PATH = "/prontuario"

export type ProntuarioSection = { slug: string; title: string; description: string; icon: ComponentType }

/** Páginas do médico, na ordem do menu. A Regulação fica em APACs e o avatar, nos laudos do laboratório. */
export const PRONTUARIO_SECTIONS: readonly ProntuarioSection[] = [
  {
    slug: "exames",
    title: "Exames",
    description: "Laudos liberados dos exames que você pediu: leia, analise e registre a evolução.",
    icon: ResultadosIcon,
  },
  {
    slug: "retornos",
    title: "Retornos",
    description: "Peça o retorno do paciente e acompanhe o que a recepção combinou.",
    icon: AgendaIcon,
  },
  {
    slug: "pendencias",
    title: "Pendências de APACs",
    description: "APACs que a Regulação devolveu para você complementar.",
    icon: AgendamentosIcon,
  },
]

export const PRONTUARIO_DEFAULT_PATH = `${PRONTUARIO_BASE_PATH}/${PRONTUARIO_SECTIONS[0].slug}`
