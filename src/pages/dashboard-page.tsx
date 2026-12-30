import { useRef, useState } from "react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { CalendarIcon } from "lucide-react"

import { AUDIT_TAB, greetingFor, type AuditTab } from "@/lib/dashboard"
import { canSeeAudit } from "@/lib/permissions"
import { firstName } from "@/lib/names"
import { useAuthenticatedUser } from "@/hooks/use-auth"
import { useNotifications } from "@/hooks/use-notifications"
import { useSession } from "@/hooks/use-session"
import { useApacsReport } from "@/hooks/use-reports"
import { useTenantName } from "@/hooks/use-tenant"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { ApacFormSheet } from "@/components/apacs/apac-form-sheet"
import { DashboardAuditCard } from "@/components/dashboard/dashboard-audit-card"
import { DashboardCreatedCard } from "@/components/dashboard/dashboard-created-card"
import { DashboardInventoryCard } from "@/components/dashboard/dashboard-inventory-card"
import { DashboardKpis } from "@/components/dashboard/dashboard-kpis"
import { DashboardLowStockCard } from "@/components/dashboard/dashboard-low-stock-card"
import { DashboardShortcuts } from "@/components/dashboard/dashboard-shortcuts"
import { DashboardStatusCard } from "@/components/dashboard/dashboard-status-card"
import { DashboardSupportStrip } from "@/components/dashboard/dashboard-support-strip"
import { DashboardUrgentCard } from "@/components/dashboard/dashboard-urgent-card"
import { BrandLoader } from "@/components/brand-loader"
import { AppHeader } from "@/components/layout/app-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

/** Corpo vazio = mês atual. Mesma chave de cache da tela de APACs e da de relatórios (sem período). */
const MONTH_REPORT_REQUEST = {}

/**
 * Visão geral do município (`DASHBOARD_ROLES`: todos menos `RECEPCIONISTA`). Só duas fontes, ambas
 * já usadas em outras telas: `POST /reports/apacs` com `{}` e `GET /notifications` (em cache pelo sino).
 */
export function DashboardPage() {
  const [now] = useState(() => new Date())
  const [auditTab, setAuditTab] = useState<AuditTab>(AUDIT_TAB.MUNICIPIO)
  const [formOpen, setFormOpen] = useState(false)
  const auditRef = useRef<HTMLDivElement>(null)

  const { claims } = useSession()
  const showAudit = claims !== null && canSeeAudit(claims.role)
  const tenantName = useTenantName()
  // Mesma query da abertura pós-login (já em cache). Sem `name` (API antiga), fica só a saudação.
  const { data: me } = useAuthenticatedUser()
  const name = me?.name === undefined ? "" : firstName(me.name)
  const greeting = name === "" ? greetingFor(now) : `${greetingFor(now)}, ${name}`
  const report = useApacsReport(MONTH_REPORT_REQUEST)
  const notifications = useNotifications()
  const support = notifications.data?.support
  const inventory = report.data?.inventory

  const month = format(now, "MMMM 'de' yyyy", { locale: ptBR })
  const monthLabel = month.charAt(0).toUpperCase() + month.slice(1)
  const today = format(now, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })

  const openSupport = () => {
    setAuditTab(AUDIT_TAB.SUPORTE)
    auditRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <>
      <AppHeader section="Gerenciamento" />

      <div className="flex flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">{greeting}</h1>
            <p className="text-muted-foreground first-letter:uppercase">
              {tenantName === undefined ? today : `${tenantName} · ${today}`}
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium">
            <CalendarIcon className="size-4 text-muted-foreground" aria-hidden />
            {monthLabel}
          </span>
        </div>
        <ProntuarioSandboxNotice />

        {support === null || support === undefined || support.count === 0 ? null : (
          <DashboardSupportStrip support={support} onOpen={openSupport} />
        )}

        {report.error === null ? null : (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível carregar os números do mês</AlertTitle>
            <AlertDescription>{report.error.message}</AlertDescription>
          </Alert>
        )}

        {/* Primeira carga do mês: marca ICOS no lugar dos cards (refetches seguem nos skeletons). */}
        {report.isPending && report.error === null ? (
          <BrandLoader label="Carregando indicadores…" />
        ) : (
          <>
            <DashboardKpis report={report.data} />

            {/*
             * Duas colunas independentes, para não sobrar vão sob a mais curta; o último card de cada uma estica e
             * as bases se alinham. Abaixo de `xl` as colunas se dissolvem (`contents`) e o `order` mantém a ordem.
             */}
            <div className="grid gap-4 *:min-w-0 xl:grid-cols-3">
              <div className="flex flex-col gap-4 *:min-w-0 max-xl:contents xl:col-span-2">
                <DashboardCreatedCard report={report.data} monthLabel={monthLabel} />
                <DashboardStatusCard countByStatus={report.data?.countByStatus} />
                {showAudit ? (
                  <div ref={auditRef} className="scroll-mt-4 *:h-full max-xl:order-1 xl:flex-1">
                    <DashboardAuditCard support={support} tab={auditTab} onTabChange={setAuditTab} />
                  </div>
                ) : inventory === null ? null : (
                  // Sem auditoria (cargos fora de `AUDIT_ROLES`): o almoxarifado ocupa o lugar dela.
                  <div className="max-xl:order-1">
                    <DashboardInventoryCard inventory={inventory} />
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-4 *:min-w-0 max-xl:contents">
                <DashboardShortcuts onCreateApac={() => setFormOpen(true)} />
                <DashboardUrgentCard urgent={notifications.data?.urgentApacs ?? undefined} />
                <DashboardLowStockCard lowStock={notifications.data?.lowStock ?? undefined} />
                {showAudit && inventory !== null ? (
                  <div className="*:h-full max-xl:order-1 xl:flex-1">
                    <DashboardInventoryCard inventory={inventory} />
                  </div>
                ) : null}
              </div>
            </div>
          </>
        )}
      </div>

      <ApacFormSheet open={formOpen} onOpenChange={setFormOpen} />
    </>
  )
}
