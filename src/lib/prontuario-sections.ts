import type { ComponentType } from "react"

import { AgendaIcon, PendenciasIcon, ResultadosIcon, UsuariosIcon } from "@/components/icons/icos-icons"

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
    slug: "pacientes",
    title: "Pacientes",
    description: "Qualquer paciente do município: ficha e linha do tempo.",
    icon: UsuariosIcon,
  },
  {
    slug: "retornos",
    title: "Retornos",
    description: "Pedidos de retorno do paciente: busque por nome ou situação.",
    icon: AgendaIcon,
  },
  {
    slug: "pendencias",
    title: "Pendências de APACs",
    description: "APACs que a Regulação devolveu para você complementar.",
    icon: PendenciasIcon,
  },
]

export const PRONTUARIO_DEFAULT_PATH = `${PRONTUARIO_BASE_PATH}/${PRONTUARIO_SECTIONS[0].slug}`
