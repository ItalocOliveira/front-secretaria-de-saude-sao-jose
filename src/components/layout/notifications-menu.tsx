import { useNavigate } from "react-router"
import { formatDistanceToNowStrict } from "date-fns"
import { ptBR } from "date-fns/locale"
import {
  BadgeCheckIcon,
  BellIcon,
  BellOffIcon,
  CalendarClockIcon,
  ClipboardCheckIcon,
  ClipboardPenIcon,
  FileSearchIcon,
  FileXIcon,
  PackageIcon,
  PhoneCallIcon,
  SignalHighIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { Fragment, type ReactNode } from "react"

import { codeOrNumber } from "@/lib/code"
import type { ReviewListItem } from "@/api/prontuario"
import { RETURN_STATUS_LABEL, suggestedPeriod, type ReturnsLocationState } from "@/lib/returns"
import { REVIEW_REASON_LABEL, type DoctorReviewLocationState, type SentReviewLocationState } from "@/lib/prontuario"
import type { LowStockItemDto, UrgentApacDto, VaccinationAlertDoseDto } from "@/api/notifications"
import { APAC_STATUS_LABEL } from "@/lib/apac"
import { useCatalogLabels } from "@/hooks/use-catalog"
import type { ApacsLocationState } from "@/lib/apac-filters"
import type { LaboratoryLocationState } from "@/lib/laboratory"
import type { ItensLocationState } from "@/lib/itens"
import { formatSchedule, type VaccinationLocationState } from "@/lib/vaccination"
import { cn } from "@/lib/utils"
import { useNotifications } from "@/hooks/use-notifications"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"

const MAX_BADGE = 99

function formatBadge(total: number) {
  return total > MAX_BADGE ? `${MAX_BADGE}+` : String(total)
}

/** "há 2 dias" — `created_at` é ISO em UTC; data inválida vira string vazia. */
function waitingFor(createdAt: string) {
  const date = new Date(createdAt)
  return Number.isNaN(date.getTime()) ? "" : formatDistanceToNowStrict(date, { locale: ptBR, addSuffix: true })
}

/** A API manda a chave do enum; uma chave que o front ainda não conhece aparece crua em vez de sumir. */
const SKELETON_ROWS = 3

function VaccinationDoseItem({
  dose,
  icon,
  onOpen,
}: {
  dose: VaccinationAlertDoseDto
  icon: ReactNode
  onOpen: () => void
}) {
  return (
    <DropdownMenuItem className="items-start" onClick={onOpen}>
      {icon}
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{dose.child_name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {dose.vaccine} · {dose.dose_label}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatSchedule(dose.scheduled_date, dose.scheduled_time)}
        </span>
      </span>
    </DropdownMenuItem>
  )
}

/**
 * Sino do header (`GET /notifications`): itens com estoque abaixo do mínimo, APACs urgentes ainda
 * na fila, pendências de APAC, retornos a contatar e vacinas atrasadas/do dia/conclusões pendentes (cada grupo vem `null` para quem não o vê). Não há "marcar como lida" — o alerta some sozinho quando o problema é resolvido. Some
 * para quem não tem acesso à rota (`RECEPCIONISTA` recebe `403`).
 */
export function NotificationsMenu() {
  const navigate = useNavigate()
  const { procedureLabel } = useCatalogLabels()
  const { data, isPending, error, enabled } = useNotifications()

  if (!enabled) {
    return null
  }

  const total = data?.total ?? 0
  const label = total === 0 ? "Notificações" : `Notificações: ${total} ${total === 1 ? "alerta" : "alertas"}`

  const openItem = (item: LowStockItemDto) => {
    const state: ItensLocationState = { search: item.name, itemId: item.id }
    void navigate("/almoxarifado", { state })
  }

  const openApac = (apac: UrgentApacDto) => {
    // Nome do paciente vai no `state`, não na URL.
    const state: ApacsLocationState = { search: apac.name, priority: "URGENTE", status: apac.status, apacId: apac.id }
    void navigate("/apacs", { state })
  }

  const openChild = (childId: string) => {
    // O id da criança vai no `state`, não na URL.
    const state: VaccinationLocationState = { childId }
    void navigate("/vacinacao", { state })
  }

  const openAllApacs = () => {
    // A listagem aceita um `status` por vez: abre no primeiro da fila (hoje `PENDENTE`).
    const state: ApacsLocationState = { priority: "URGENTE", status: data?.urgentApacs?.statuses[0] ?? "PENDENTE" }
    void navigate("/apacs", { state })
  }

  const openReviewToAnswer = (review: ReviewListItem) => {
    const state: DoctorReviewLocationState = { reviewId: review.id }
    void navigate("/prontuario/pendencias", { state })
  }

  const openReviewToCheck = (review: ReviewListItem) => {
    // Nome do paciente vai no `state`, não na URL.
    const code = codeOrNumber(review.protocolCode, review.protocol, "APAC nº ")
    const state: SentReviewLocationState = {
      apacId: review.apacId,
      label: `${code} · ${review.patientName}`,
      patientName: review.patientName,
    }
    void navigate("/apacs/pendencias", { state })
  }

  const openLabReports = (state: LaboratoryLocationState) => {
    void navigate("/laboratorio/laudos", { state })
  }

  const openReturns = (target?: ReturnsLocationState["target"]) => {
    // O contato é feito pela tela de retornos, na visão da recepção.
    const state: ReturnsLocationState = { view: "RECEPCAO", target }
    void navigate("/prontuario/retornos", { state })
  }

  const lowStock = data?.lowStock ?? null
  const urgentApacs = data?.urgentApacs ?? null
  const vaccination = data?.vaccination ?? null

  // Cada grupo vem `null` para o cargo que não o enxerga; só os com alerta entram no menu.
  const sections: { key: string; node: ReactNode }[] = []

  if (lowStock !== null && lowStock.count > 0) {
    sections.push({
      key: "lowStock",
      node: (
        <DropdownMenuGroup>
          <DropdownMenuLabel>Estoque baixo · {lowStock.count}</DropdownMenuLabel>
          {lowStock.items.map((item) => (
            <DropdownMenuItem key={item.id} className="items-start" onClick={() => openItem(item)}>
              <PackageIcon className="mt-0.5 text-muted-foreground" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{item.name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {item.amount} em estoque (mínimo {item.min_amount})
                </span>
              </span>
            </DropdownMenuItem>
          ))}
          {lowStock.count > lowStock.items.length ? (
            <DropdownMenuItem
              className="justify-center text-muted-foreground"
              onClick={() => navigate("/almoxarifado")}
            >
              Ver almoxarifado ({lowStock.count} itens)
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      ),
    })
  }

  const labLowStock = data?.labLowStock ?? null
  if (labLowStock !== null && labLowStock.count > 0) {
    sections.push({
      key: "labLowStock",
      node: (
        <DropdownMenuGroup>
          <DropdownMenuLabel>Estoque baixo no laboratório · {labLowStock.count}</DropdownMenuLabel>
          {labLowStock.items.map((item) => (
            <DropdownMenuItem
              key={item.id}
              className="items-start"
              onClick={() => navigate("/laboratorio/almoxarifado")}
            >
              <PackageIcon className="mt-0.5 text-muted-foreground" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{item.name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {item.amount} {item.unit} (mínimo {item.min_amount})
                  {item.expired_amount > 0 ? ` · ${item.expired_amount} vencido(s)` : ""}
                </span>
              </span>
            </DropdownMenuItem>
          ))}
          {labLowStock.count > labLowStock.items.length ? (
            <DropdownMenuItem
              className="justify-center text-muted-foreground"
              onClick={() => navigate("/laboratorio/almoxarifado")}
            >
              Ver almoxarifado ({labLowStock.count} insumos)
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      ),
    })
  }

  const labReportGroups = [
    {
      key: "labReportsRejected",
      title: "Laudos recusados",
      alert: data?.labReportsRejected,
      icon: FileXIcon,
      iconClass: "text-destructive",
      verb: "Recusado",
      filter: "rejected",
    },
    {
      key: "labReportsToReview",
      title: "Laudos para conferir",
      alert: data?.labReportsToReview,
      icon: FileSearchIcon,
      iconClass: "text-info",
      verb: "Enviado",
      filter: "pending",
    },
  ] as const

  for (const group of labReportGroups) {
    const alert = group.alert
    if (!alert || alert.count === 0) continue
    sections.push({
      key: group.key,
      node: (
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            {group.title} · {alert.count}
          </DropdownMenuLabel>
          {alert.items.map((report) => (
            <DropdownMenuItem
              key={report.report_id}
              className="items-start"
              onClick={() => openLabReports({ orderId: report.order_id })}
            >
              <group.icon className={cn("mt-0.5", group.iconClass)} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">
                  <span className="text-muted-foreground tabular-nums">
                    {codeOrNumber(report.order_code, report.order_number, "#")}
                  </span>{" "}
                  · {report.patient_name}
                </span>
                <span className="truncate text-xs text-muted-foreground">{report.exams.join(", ")}</span>
                <span className="text-xs text-muted-foreground">
                  {group.verb} {waitingFor(report.since)}
                </span>
              </span>
            </DropdownMenuItem>
          ))}
          {alert.count > alert.items.length ? (
            <DropdownMenuItem
              className="justify-center text-muted-foreground"
              onClick={() => openLabReports({ filter: group.filter })}
            >
              Ver todos ({alert.count} laudos)
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      ),
    })
  }

  const reviewGroups = [
    {
      key: "apacReviewsToAnswer",
      title: "Pendências para responder",
      alert: data?.apacReviewsToAnswer,
      icon: ClipboardPenIcon,
      iconClass: "text-warning",
      path: "/prontuario/pendencias",
      onOpen: openReviewToAnswer,
    },
    {
      key: "apacReviewsToCheck",
      title: "Respostas para conferir",
      alert: data?.apacReviewsToCheck,
      icon: ClipboardCheckIcon,
      iconClass: "text-success",
      path: "/apacs/pendencias",
      onOpen: openReviewToCheck,
    },
  ]

  for (const group of reviewGroups) {
    const alert = group.alert
    if (!alert || alert.count === 0) continue
    sections.push({
      key: group.key,
      node: (
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            {group.title} · {alert.count}
          </DropdownMenuLabel>
          {alert.items.map((review) => (
            <DropdownMenuItem key={review.id} className="items-start" onClick={() => group.onOpen(review)}>
              <group.icon className={cn("mt-0.5", group.iconClass)} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">
                  <span className="text-muted-foreground tabular-nums">
                    {codeOrNumber(review.protocolCode, review.protocol, "#")}
                  </span>{" "}
                  · {review.patientName}
                </span>
                <span className="truncate text-xs text-muted-foreground">{procedureLabel(review.procedure)}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {review.priority === "URGENTE" ? "Urgente · " : ""}
                  {REVIEW_REASON_LABEL[review.reason]} {waitingFor(review.respondedAt ?? review.requestedAt)}
                </span>
              </span>
            </DropdownMenuItem>
          ))}
          {alert.count > alert.items.length ? (
            <DropdownMenuItem className="justify-center text-muted-foreground" onClick={() => navigate(group.path)}>
              Ver todas ({alert.count} pendências)
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      ),
    })
  }

  const returnsToContact = data?.returnsToContact ?? null
  if (returnsToContact !== null && returnsToContact.count > 0) {
    sections.push({
      key: "returnsToContact",
      node: (
        <DropdownMenuGroup>
          <DropdownMenuLabel>Retornos a contatar · {returnsToContact.count}</DropdownMenuLabel>
          {returnsToContact.items.map((item) => (
            <DropdownMenuItem
              key={item.id}
              className="items-start"
              onClick={() => openReturns({ id: item.id, name: item.patientName })}
            >
              <PhoneCallIcon
                className={cn("mt-0.5", item.status === "AUSENTE" ? "text-destructive" : "text-warning")}
              />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{item.patientName}</span>
                <span className="truncate text-xs text-muted-foreground">{item.doctorName}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {RETURN_STATUS_LABEL[item.status]} · {suggestedPeriod(item)}
                </span>
              </span>
            </DropdownMenuItem>
          ))}
          {returnsToContact.count > returnsToContact.items.length ? (
            <DropdownMenuItem className="justify-center text-muted-foreground" onClick={() => openReturns()}>
              Ver retornos ({returnsToContact.count} a contatar)
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      ),
    })
  }

  if (urgentApacs !== null && urgentApacs.count > 0) {
    sections.push({
      key: "urgentApacs",
      node: (
        <DropdownMenuGroup>
          <DropdownMenuLabel>APACs urgentes na fila · {urgentApacs.count}</DropdownMenuLabel>
          {urgentApacs.items.map((apac) => (
            <DropdownMenuItem key={apac.id} className="items-start" onClick={() => openApac(apac)}>
              <SignalHighIcon className="mt-0.5 text-destructive" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">
                  <span className="text-muted-foreground tabular-nums">
                    {codeOrNumber(apac.protocol_code, apac.protocol_number, "#")}
                  </span>{" "}
                  · {apac.name}
                </span>
                <span className="truncate text-xs text-muted-foreground">{procedureLabel(apac.procedure)}</span>
                <span className="text-xs text-muted-foreground">
                  {APAC_STATUS_LABEL[apac.status] ?? apac.status} {waitingFor(apac.created_at)}
                </span>
              </span>
            </DropdownMenuItem>
          ))}
          {urgentApacs.count > urgentApacs.items.length ? (
            <DropdownMenuItem className="justify-center text-muted-foreground" onClick={openAllApacs}>
              Ver todas ({urgentApacs.count} APACs)
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      ),
    })
  }

  if (vaccination !== null) {
    const vaccinationGroups = [
      { key: "overdue", title: "Vacinas atrasadas", icon: TriangleAlertIcon, iconClass: "text-destructive" },
      { key: "today", title: "Vacinas para hoje", icon: CalendarClockIcon, iconClass: "text-warning" },
    ] as const

    for (const group of vaccinationGroups) {
      const alert = vaccination[group.key]
      if (alert.count === 0) continue
      sections.push({
        key: `vaccination-${group.key}`,
        node: (
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              {group.title} · {alert.count}
            </DropdownMenuLabel>
            {alert.items.map((dose) => (
              <VaccinationDoseItem
                key={dose.dose_id}
                dose={dose}
                icon={<group.icon className={cn("mt-0.5", group.iconClass)} />}
                onOpen={() => openChild(dose.child_id)}
              />
            ))}
            {alert.count > alert.items.length ? (
              <DropdownMenuItem className="justify-center text-muted-foreground" onClick={() => navigate("/vacinacao")}>
                Ver vacinação infantil ({alert.count} doses)
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuGroup>
        ),
      })
    }

    if (vaccination.pendingConclusion.count > 0) {
      const { count, items } = vaccination.pendingConclusion
      sections.push({
        key: "vaccination-pendingConclusion",
        node: (
          <DropdownMenuGroup>
            <DropdownMenuLabel>Conclusão de vacinação pendente · {count}</DropdownMenuLabel>
            {items.map((child) => (
              <DropdownMenuItem key={child.child_id} className="items-start" onClick={() => openChild(child.child_id)}>
                <BadgeCheckIcon className="mt-0.5 text-success" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{child.child_name}</span>
                  <span className="text-xs text-muted-foreground">Todas as doses aplicadas — confirmar conclusão</span>
                </span>
              </DropdownMenuItem>
            ))}
            {count > items.length ? (
              <DropdownMenuItem className="justify-center text-muted-foreground" onClick={() => navigate("/vacinacao")}>
                Ver vacinação infantil ({count} crianças)
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuGroup>
        ),
      })
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" className="relative" aria-label={label}>
            <BellIcon />
            {total > 0 ? (
              <Badge variant="destructive" className="absolute -top-0.5 -right-1 px-1 tabular-nums">
                {formatBadge(total)}
              </Badge>
            ) : null}
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))]">
        {isPending ? (
          <DropdownMenuGroup>
            <DropdownMenuLabel>Carregando alertas…</DropdownMenuLabel>
            <div className="flex flex-col gap-2 p-1.5">
              {Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <Skeleton key={index} className="h-9 w-full" />
              ))}
            </div>
          </DropdownMenuGroup>
        ) : error !== null && data === undefined ? (
          <DropdownMenuGroup>
            <DropdownMenuLabel>Não foi possível carregar os alertas</DropdownMenuLabel>
            <p className="px-1.5 pb-1.5 text-sm text-muted-foreground">{error.message}</p>
          </DropdownMenuGroup>
        ) : data === undefined || data.total === 0 ? (
          <Empty className="p-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BellOffIcon />
              </EmptyMedia>
              <EmptyTitle>Nenhum alerta</EmptyTitle>
              <EmptyDescription>Nada pendente no momento.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            {sections.map((section, index) => (
              <Fragment key={section.key}>
                {index > 0 ? <DropdownMenuSeparator /> : null}
                {section.node}
              </Fragment>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
