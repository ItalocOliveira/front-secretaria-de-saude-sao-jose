import { BookOpenIcon } from "lucide-react"
import { AgendamentosIcon, FichasIcon, ResultadosIcon, AlmoxarifadoIcon } from "@/components/icons/icos-icons"
import { LAB_ROLES, LAB_STOCK_ROLES, LAB_CONFIG_ROLES } from "@/lib/permissions"
export const labSections = [
  {
    key: "care",
    title: "Fichas",
    description: "Cadastre pedidos e consulte os exames solicitados em cada atendimento.",
    icon: FichasIcon,
    url: "/laboratorio",
    roles: LAB_ROLES,
  },
  {
    key: "agenda",
    title: "Agendamentos",
    description: "Consulte horários, vagas e visitas domiciliares no horário de Brasília.",
    icon: AgendamentosIcon,
    url: "/laboratorio/agenda",
    roles: LAB_ROLES,
  },
  {
    key: "results",
    title: "Resultados de exames",
    description: "Acompanhe os exames e consulte o histórico de versões dos laudos.",
    icon: ResultadosIcon,
    url: "/laboratorio/resultados",
    roles: LAB_ROLES,
  },
  {
    key: "stock",
    title: "Almoxarifado do laboratório",
    description: "Controle os insumos, lotes e equipamentos do laboratório.",
    icon: AlmoxarifadoIcon,
    url: "/laboratorio/almoxarifado",
    roles: LAB_STOCK_ROLES,
  },
  {
    key: "catalog",
    title: "Catálogo",
    description: "Gerencie os exames disponíveis para novos pedidos no município.",
    icon: BookOpenIcon,
    url: "/laboratorio/catalogo",
    roles: LAB_CONFIG_ROLES,
  },
] as const
export type LabSection = (typeof labSections)[number]
