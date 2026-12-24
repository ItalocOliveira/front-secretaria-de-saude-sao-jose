import { AppHeader } from "@/components/layout/app-header"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { ReturnCalendar } from "@/components/returns/return-calendar"

/**
 * Prontuário → Agendamentos: o calendário dos retornos, do lado da recepção (comunicado 2026-12-22-prontuario-retornos).
 * Em teste, só `TESTER`. Quem aguarda horário é buscado em Prontuário → Retornos.
 */
export function ReturnsPage() {
  return (
    <>
      <AppHeader section="Prontuário" page="Agendamentos" />

      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">Agendamentos</h1>
          <p className="text-muted-foreground">Os retornos com horário marcado, dia a dia.</p>
        </div>

        <ProntuarioSandboxNotice />

        <ReturnCalendar side="RECEPCAO" />
      </div>
    </>
  )
}
