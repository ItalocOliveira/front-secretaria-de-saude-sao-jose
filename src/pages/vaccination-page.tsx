import { useState } from "react"
import { useLocation } from "react-router"
import { BabyIcon, CalendarDaysIcon, CalendarRangeIcon, StethoscopeIcon } from "lucide-react"

import { AppHeader } from "@/components/layout/app-header"
import { AgendaTab } from "@/components/vaccination/agenda-tab"
import { ChildDetailsDialog } from "@/components/vaccination/child-details-dialog"
import { CalendarTab } from "@/components/vaccination/calendar-tab"
import { ChildrenTab } from "@/components/vaccination/children-tab"
import { ProfessionalsTab } from "@/components/vaccination/professionals-tab"
import { SandboxNotice } from "@/components/vaccination/sandbox-notice"
import { readVaccinationLocationState } from "@/lib/vaccination"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

type VaccinationTab = "criancas" | "agenda" | "profissionais" | "calendario"

/**
 * Vacinação infantil (0 a 24 meses, calendário PNI): crianças e acompanhamento, agenda geral,
 * profissionais e calendário PNI do município. Contrato em `.docs/att-backend/2026-12-16-modulo-vacinacao-infantil.md`.
 */
export function VaccinationPage() {
  const [tab, setTab] = useState<VaccinationTab>("criancas")
  const location = useLocation()
  const [openChildId, setOpenChildId] = useState<string | null>(null)
  const [handledKey, setHandledKey] = useState<string | null>(null)

  // O sino manda `{ childId }` no `location.state`: abre a ficha uma vez por navegação (também com a página já aberta).
  if (handledKey !== location.key) {
    setHandledKey(location.key)
    const childId = readVaccinationLocationState(location.state)
    if (childId !== null) setOpenChildId(childId)
  }

  return (
    <>
      <AppHeader section="Vacinação infantil" />

      <div className="flex flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">Vacinação infantil</h1>
          <p className="text-muted-foreground">
            Acompanhamento vacinal de crianças de 0 a 24 meses, com agendamento e registro das aplicações.
          </p>
        </div>

        <SandboxNotice />

        <Tabs value={tab} onValueChange={(value) => setTab(value as VaccinationTab)} className="gap-5">
          <TabsList className="self-start">
            <TabsTrigger value="criancas">
              <BabyIcon data-icon="inline-start" />
              Crianças
            </TabsTrigger>
            <TabsTrigger value="agenda">
              <CalendarDaysIcon data-icon="inline-start" />
              Agenda
            </TabsTrigger>
            <TabsTrigger value="profissionais">
              <StethoscopeIcon data-icon="inline-start" />
              Profissionais
            </TabsTrigger>
            <TabsTrigger value="calendario">
              <CalendarRangeIcon data-icon="inline-start" />
              Calendário
            </TabsTrigger>
          </TabsList>

          {/* Só a aba ativa monta: a agenda e a lista não buscam em segundo plano. */}
          <TabsContent value="criancas" className="min-w-0">
            <ChildrenTab />
          </TabsContent>
          <TabsContent value="agenda" className="min-w-0">
            <AgendaTab />
          </TabsContent>
          <TabsContent value="profissionais" className="min-w-0">
            <ProfessionalsTab />
          </TabsContent>
          <TabsContent value="calendario" className="min-w-0">
            <CalendarTab />
          </TabsContent>
        </Tabs>
      </div>

      <ChildDetailsDialog childId={openChildId} onOpenChange={(open) => (open ? null : setOpenChildId(null))} />
    </>
  )
}
