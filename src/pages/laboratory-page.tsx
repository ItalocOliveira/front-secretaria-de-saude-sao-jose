import { Outlet, useLocation } from "react-router"

import { AppHeader } from "@/components/layout/app-header"
import { LaboratorySandboxNotice } from "@/components/laboratory/sandbox-notice"
import { LABORATORY_BASE_PATH, LABORATORY_SECTIONS } from "@/lib/laboratory-sections"

/**
 * Laboratório: fichas de exames, agendamentos, resultados (laudos em PDF), almoxarifado e catálogo. É o layout do
 * módulo: cada seção é uma rota filha, escolhida pelo menu lateral (só a da rota monta, então nada busca em segundo plano).
 * Contrato em `.docs/att-backend/2026-12-17-modulo-laboratorio.md`; cada cargo vê só os grupos de rotas que a API libera (`src/lib/permissions.ts`).
 */
export function LaboratoryPage() {
  const { pathname } = useLocation()
  const section = LABORATORY_SECTIONS.find((item) => pathname === `${LABORATORY_BASE_PATH}/${item.slug}`)

  return (
    <>
      <AppHeader section="Laboratório" page={section?.title} />

      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">
            {section?.title ?? "Laboratório"}
          </h1>
          <p className="text-muted-foreground">
            {section?.description ?? "Fichas, agendamentos, resultados de exames e almoxarifado."}
          </p>
        </div>

        <LaboratorySandboxNotice />

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </>
  )
}
