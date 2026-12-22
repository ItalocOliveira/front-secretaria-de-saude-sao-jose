import { Outlet, useLocation } from "react-router"

import { AppHeader } from "@/components/layout/app-header"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { PRONTUARIO_BASE_PATH, PRONTUARIO_SECTIONS } from "@/lib/prontuario-sections"

/**
 * Prontuário do médico (contratos `.docs/att-backend/2026-12-21-prontuario-*`), por enquanto só para o `TESTER`
 * e em modo de teste. Cada seção é uma rota filha, escolhida pelo menu lateral.
 */
export function ProntuarioPage() {
  const { pathname } = useLocation()
  const section = PRONTUARIO_SECTIONS.find((item) => pathname === `${PRONTUARIO_BASE_PATH}/${item.slug}`)

  return (
    <>
      <AppHeader section="Prontuário" page={section?.title} />

      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">
            {section?.title ?? "Prontuário"}
          </h1>
          <p className="text-muted-foreground">{section?.description}</p>
        </div>

        <ProntuarioSandboxNotice />

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </>
  )
}
