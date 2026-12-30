import { useEffect, useRef, type ReactNode } from "react"
import { createPortal } from "react-dom"

import type { PatientFullRecord, ReviewReason, ReviewState } from "@/api/prontuario"
import type { ReturnAction, ReturnStatus } from "@/api/returns"
import { useAuthenticatedUser } from "@/hooks/use-auth"
import { useCatalogLabels, useUnitLabel } from "@/hooks/use-catalog"
import { useTenantName } from "@/hooks/use-tenant"
import { TenantLogo } from "@/components/tenant-logo"
import { APAC_PRIORITY_LABEL, APAC_STATUS_LABEL } from "@/lib/apac"
import { LAB_LOCATION_LABEL, LAB_STATE_LABEL } from "@/lib/laboratory"
import { printPage } from "@/lib/print"
import {
  formatDay,
  formatPatientBirth,
  formatProntuarioInstant,
  REVIEW_REASON_LABEL,
  REVIEW_STATE_LABEL,
} from "@/lib/prontuario"
import { RETURN_ACTION_LABEL, RETURN_STATUS_LABEL, suggestedPeriod } from "@/lib/returns"

/** Rótulo do código; um valor que o front ainda não conhece sai como veio. */
const labelOf = (labels: Record<string, string>, value: string) => labels[value] ?? value

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="m-0 break-after-avoid border-b pb-1 text-[12pt] font-semibold">
        {title} <span className="text-[9pt] font-normal text-muted-foreground">({count})</span>
      </h2>
      {count === 0 ? <p className="m-0 text-muted-foreground">Nenhum registro.</p> : children}
    </section>
  )
}

function Entry({ title, superseded, children }: { title: string; superseded?: boolean; children: ReactNode }) {
  return (
    <article className="flex flex-col gap-1 rounded-md border p-2">
      <h3 className="m-0 break-after-avoid text-[9.5pt] font-semibold">
        {superseded ? <span className="mr-1.5 rounded border border-foreground px-1">SUBSTITUÍDO</span> : null}
        {title}
      </h3>
      {children}
    </article>
  )
}

/** Campo sem valor não ocupa linha. */
function Field({ label, value }: { label: string; value: string | null | undefined }) {
  if (value === null || value === undefined || value === "") return null
  return (
    <p className="m-0 break-words whitespace-pre-wrap">
      <span className="font-semibold">{label}: </span>
      {value}
    </p>
  )
}

/**
 * PDF do prontuário (comunicado `2026-12-30-prontuario-completo-para-pdf`): monta, abre a impressão do navegador e
 * avisa com `onDone` para o conteúdo ser descartado. Vai num portal no `body` para o papel não levar a tela.
 */
export function RecordPrintDocument({ record, onDone }: { record: PatientFullRecord; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const { data: user, isPending: userPending } = useAuthenticatedUser()
  const tenantName = useTenantName()
  const { procedureLabel, acsLabel } = useCatalogLabels()
  const unitLabel = useUnitLabel()
  const { patient, retention } = record
  const generatedAt = formatProntuarioInstant(record.generatedAt)

  useEffect(() => {
    const node = ref.current
    if (node === null || userPending) return
    let cancelled = false
    // Sem esperar, as logos sairiam em branco no papel.
    void Promise.all([...node.querySelectorAll("img")].map((image) => image.decode().catch(() => undefined))).then(
      () => {
        if (cancelled) return
        window.addEventListener("afterprint", onDone, { once: true })
        // O nome do arquivo não leva o nome do paciente: ele fica visível na pasta de downloads.
        printPage(`Prontuario - ${new Date(record.generatedAt).toLocaleDateString("pt-BR").replaceAll("/", "-")}`)
      }
    )
    return () => {
      cancelled = true
    }
  }, [record, userPending, onDone])

  return createPortal(
    <div ref={ref} data-slot="print-record" className="text-[9pt] leading-snug text-foreground">
      {/* Tabela só para o navegador repetir o aviso e o rodapé em todas as folhas. */}
      <table className="w-full">
        <thead>
          <tr>
            <td className="pb-2 text-[8pt] font-semibold uppercase">
              Documento sigiloso · contém dados pessoais de saúde
            </td>
          </tr>
        </thead>
        <tfoot>
          <tr>
            <td className="pt-2 text-[7.5pt] text-muted-foreground">
              Gerado em {generatedAt} por {user?.name ?? "usuário autenticado"}.
              {retention.retainUntil === null
                ? ""
                : ` Guarda mínima de ${retention.years} anos, até ${formatDay(retention.retainUntil)}.`}
            </td>
          </tr>
        </tfoot>
        <tbody>
          <tr>
            <td>
              <div className="flex flex-col gap-4">
                <header className="flex items-center justify-between gap-3">
                  <TenantLogo kind="prefeitura" alt="Prefeitura" className="h-12 w-auto object-contain" />
                  <div className="text-center">
                    <p className="m-0 text-[9pt]">{tenantName}</p>
                    <h1 className="m-0 text-[15pt] font-semibold">Prontuário do paciente</h1>
                  </div>
                  <TenantLogo kind="secretaria" alt="Secretaria de Saúde" className="h-12 w-auto object-contain" />
                </header>

                <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-md border p-2">
                  <Field label="Nome" value={patient.name} />
                  <Field label="Nascimento" value={formatPatientBirth(patient)} />
                  <Field label="CPF" value={patient.cpf} />
                  <Field label="CNS" value={patient.cns} />
                  <Field label="Telefone" value={patient.phone} />
                  <Field label="Município" value={patient.municipality} />
                </div>

                <Section title="Evoluções clínicas" count={record.evolutions.length}>
                  {record.evolutions.map((item) => (
                    <Entry
                      key={item.id}
                      superseded={item.superseded}
                      title={`${formatDay(item.occurredAt)} · ${item.author} · versão ${item.version}`}
                    >
                      <Field label="Motivo" value={item.reason} />
                      <Field label="Avaliação" value={item.assessment} />
                      <Field label="Conduta" value={item.plan} />
                      <Field label="CID" value={item.cid} />
                      <Field label="Justificativa da correção" value={item.correctionReason} />
                      <Field label="Concluída em" value={formatProntuarioInstant(item.concludedAt)} />
                    </Entry>
                  ))}
                </Section>

                <Section title="Exames e laudos" count={record.labOrders.length}>
                  {record.labOrders.map((order) => (
                    <div key={order.id} className="flex flex-col gap-1">
                      <Entry title={`${order.code} · ${formatProntuarioInstant(order.createdAt)}`}>
                        <Field label="Exames" value={order.exams.join(", ")} />
                        <Field label="Situação" value={labelOf(LAB_STATE_LABEL, order.status)} />
                        <Field label="Solicitante" value={order.requester} />
                        <Field label="Local" value={labelOf(LAB_LOCATION_LABEL, order.location)} />
                        <Field
                          label="Agendado para"
                          value={order.scheduledFor === null ? null : formatProntuarioInstant(order.scheduledFor)}
                        />
                      </Entry>
                      {order.reports.map((report) => (
                        <Entry
                          key={report.id}
                          superseded={report.superseded}
                          title={`Laudo de ${order.code} · versão ${report.version} · liberado em ${formatProntuarioInstant(report.releasedAt)}`}
                        >
                          <Field label="Exames" value={report.exams.join(", ")} />
                          <Field label="Liberado por" value={report.releasedBy} />
                          <Field label="Observações" value={report.notes} />
                          <Field label="Motivo da retificação" value={report.correctionReason} />
                          {report.analyses.map((analysis) => (
                            <Field
                              key={`${analysis.author}-${analysis.concludedAt}`}
                              label={`Análise de ${analysis.author} (${formatProntuarioInstant(analysis.concludedAt)})`}
                              value={analysis.evaluation ?? "Sem avaliação escrita."}
                            />
                          ))}
                          {report.messages.map((message, index) => (
                            <Field
                              key={index}
                              label={`${message.side === "MEDICO" ? "Médico" : "Laboratório"} · ${message.author} (${formatProntuarioInstant(message.createdAt)})`}
                              value={message.text}
                            />
                          ))}
                        </Entry>
                      ))}
                    </div>
                  ))}
                </Section>

                <Section title="APACs" count={record.apacs.length}>
                  {record.apacs.map((apac) => (
                    <Entry key={apac.id} title={`${apac.code} · ${formatProntuarioInstant(apac.createdAt)}`}>
                      <Field label="Procedimento" value={procedureLabel(apac.procedure)} />
                      <Field label="Situação" value={labelOf(APAC_STATUS_LABEL, apac.status)} />
                      <Field label="Prioridade" value={labelOf(APAC_PRIORITY_LABEL, apac.priority)} />
                      <Field label="ACS" value={acsLabel(apac.acs)} />
                      <Field label="Unidade" value={apac.unit === null ? null : unitLabel(apac.unit)} />
                      <Field label="Observação" value={apac.note} />
                      <Field label="PDF anexado" value={apac.hasPdf ? "Sim (não incluído neste documento)" : "Não"} />
                      {apac.reviews.map((review) => (
                        <div key={review.round} className="flex flex-col gap-1 border-l-2 pl-2">
                          <p className="m-0 font-semibold">
                            Pendência {review.round} · {labelOf(REVIEW_REASON_LABEL, review.reason as ReviewReason)} ·{" "}
                            {labelOf(REVIEW_STATE_LABEL, review.status as ReviewState)}
                          </p>
                          <Field
                            label={`Pedido de ${review.requestedBy} (${formatProntuarioInstant(review.requestedAt)})`}
                            value={review.request}
                          />
                          <Field
                            label={`Resposta de ${review.respondedBy ?? "—"} (${formatProntuarioInstant(review.respondedAt)})`}
                            value={review.response}
                          />
                          <Field
                            label="Encerrada"
                            value={
                              review.closedAt === null
                                ? null
                                : `${formatProntuarioInstant(review.closedAt)} por ${review.closedBy ?? "—"}`
                            }
                          />
                          <Field
                            label="Anexos (não incluídos)"
                            value={review.attachments.map((file) => file.name).join(", ")}
                          />
                        </div>
                      ))}
                    </Entry>
                  ))}
                </Section>

                <Section title="Retornos" count={record.returns.length}>
                  {record.returns.map((item) => (
                    <Entry
                      key={item.id}
                      title={`${formatProntuarioInstant(item.createdAt)} · ${labelOf(RETURN_STATUS_LABEL, item.status as ReturnStatus)}`}
                    >
                      <Field label="Médico" value={item.doctor} />
                      <Field label="Local" value={labelOf(LAB_LOCATION_LABEL, item.location)} />
                      <Field label="Período sugerido" value={suggestedPeriod(item)} />
                      <Field
                        label="Agendado para"
                        value={item.scheduledAt === null ? null : formatProntuarioInstant(item.scheduledAt)}
                      />
                      <Field label="Motivo" value={item.reason} />
                      <Field label="Orientações" value={item.notes} />
                      {item.events.map((event, index) => (
                        <p key={index} className="m-0 text-muted-foreground">
                          {formatProntuarioInstant(event.createdAt)} ·{" "}
                          {labelOf(RETURN_ACTION_LABEL, event.action as ReturnAction)} · {event.author}
                          {event.scheduledAt === null ? "" : ` · para ${formatProntuarioInstant(event.scheduledAt)}`}
                          {event.note === null ? "" : ` · ${event.note}`}
                        </p>
                      ))}
                    </Entry>
                  ))}
                </Section>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>,
    document.body
  )
}
