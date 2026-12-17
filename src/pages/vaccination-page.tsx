import { useState } from "react"
import { Outlet, useLocation } from "react-router"

import { AppHeader } from "@/components/layout/app-header"
import { ChildDetailsDialog } from "@/components/vaccination/child-details-dialog"
import { SandboxNotice } from "@/components/vaccination/sandbox-notice"
import { readVaccinationLocationState } from "@/lib/vaccination"
import { VACCINATION_BASE_PATH, VACCINATION_SECTIONS } from "@/lib/vaccination-sections"

/**
 * Vacinação infantil (0 a 24 meses, calendário PNI). É o layout do módulo: cada seção (crianças,
 * agenda, profissionais, calendário) é uma rota filha, escolhida pelo menu lateral. Só a seção da
 * rota monta, então a agenda e a lista não buscam em segundo plano.
 * Contrato em `.docs/att-backend/2026-12-16-modulo-vacinacao-infantil.md`.
 */
export function VaccinationPage() {
  const location = useLocation()
  const [openChildId, setOpenChildId] = useState<string | null>(null)
  const [handledKey, setHandledKey] = useState<string | null>(null)

  const section = VACCINATION_SECTIONS.find((item) => location.pathname === `${VACCINATION_BASE_PATH}/${item.slug}`)

  // O sino manda `{ childId }` no `location.state`: abre a ficha uma vez por navegação (também com a página já aberta).
  if (handledKey !== location.key) {
    setHandledKey(location.key)
    const childId = readVaccinationLocationState(location.state)
    if (childId !== null) setOpenChildId(childId)
  }

  return (
    <>
      <AppHeader section="Vacinação infantil" page={section?.title} />

      <div className="flex flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">Vacinação infantil</h1>
          <p className="text-muted-foreground">
            Acompanhamento vacinal de crianças de 0 a 24 meses, com agendamento e registro das aplicações.
          </p>
        </div>

        <SandboxNotice />

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>

      <ChildDetailsDialog childId={openChildId} onOpenChange={(open) => (open ? null : setOpenChildId(null))} />
    </>
  )
}
