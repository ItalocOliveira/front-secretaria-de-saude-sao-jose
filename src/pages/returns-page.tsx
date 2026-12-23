import { AppHeader } from "@/components/layout/app-header"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { ReturnCalendar } from "@/components/returns/return-calendar"
import { ReturnList } from "@/components/returns/return-list"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

/** Retornos, lado da recepção (comunicado 2026-12-22-prontuario-retornos): em teste, só `TESTER`. */
export function ReturnsPage() {
  return (
    <>
      <AppHeader section="Retornos" />

      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">Retornos</h1>
          <p className="text-muted-foreground">Combine o horário com o paciente e registre se ele compareceu.</p>
        </div>

        <ProntuarioSandboxNotice />

        <Tabs defaultValue="fila">
          <TabsList>
            <TabsTrigger value="fila">Aguardando contato</TabsTrigger>
            <TabsTrigger value="agenda">Agenda</TabsTrigger>
            <TabsTrigger value="todos">Todos</TabsTrigger>
          </TabsList>
          <TabsContent value="fila">
            <ReturnList side="RECEPCAO" status="AGUARDANDO_CONTATO" />
          </TabsContent>
          <TabsContent value="agenda">
            <ReturnCalendar side="RECEPCAO" />
          </TabsContent>
          <TabsContent value="todos">
            <ReturnList side="RECEPCAO" />
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}
