import { useState } from "react"
import { MessageSquareIcon, RefreshCwIcon } from "lucide-react"

import { codeOrNumber } from "@/lib/code"
import type { LabQuestion } from "@/api/report-messages"
import { useLabQuestions } from "@/hooks/use-report-messages"
import { formatProntuarioInstant } from "@/lib/prontuario"
import { cn } from "@/lib/utils"
import { ListPagination } from "@/components/list-pagination"
import { ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { ReportThread } from "@/components/prontuario/report-thread"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

/** Perguntas de médicos sem resposta. Abrir a conversa não tira da lista; responder tira. */
export function ReportQuestionsCard({ onOpenOrder }: { onOpenOrder: (orderId: string) => void }) {
  const [page, setPage] = useState(1)
  const [question, setQuestion] = useState<LabQuestion | null>(null)
  const questions = useLabQuestions(page)
  const data = questions.data

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          Perguntas de médicos
          {data === undefined ? null : (
            <Badge variant={data.pagination.total > 0 ? "warning" : "secondary"} className="tabular-nums">
              {data.pagination.total}
            </Badge>
          )}
        </CardTitle>
        <CardAction>
          <Button size="sm" variant="ghost" disabled={questions.isFetching} onClick={() => void questions.refetch()}>
            <RefreshCwIcon data-icon="inline-start" className={cn(questions.isFetching && "animate-spin")} />
            Atualizar
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <ErrorAlert error={questions.error} title="Não foi possível carregar as perguntas" />
        {data === undefined ? (
          questions.error === null ? (
            <ListSkeleton />
          ) : null
        ) : data.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma pergunta esperando resposta.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.data.map((item) => (
              <li key={item.reportId} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">
                    Ficha {codeOrNumber(item.orderCode, item.orderNumber, "#")} · {item.patientName}
                  </span>
                  <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
                    Versão {item.version}
                    {item.closed ? " (retificada)" : ""} · esperando desde {formatProntuarioInstant(item.waitingSince)}
                  </span>
                </div>
                {item.unread > 0 ? (
                  <Badge variant="info">
                    {item.unread} {item.unread === 1 ? "nova" : "novas"}
                  </Badge>
                ) : (
                  <Badge variant="warning">Sem resposta</Badge>
                )}
                <Button size="sm" onClick={() => setQuestion(item)}>
                  <MessageSquareIcon data-icon="inline-start" />
                  Responder
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {data === undefined || data.pagination.totalPages <= 1 ? null : (
        <ListPagination pagination={data.pagination} label="perguntas" onPageChange={setPage} />
      )}

      <Dialog open={question !== null} onOpenChange={(open) => (open ? null : setQuestion(null))}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          {question === null ? null : (
            <>
              <DialogHeader>
                <DialogTitle>
                  Ficha {codeOrNumber(question.orderCode, question.orderNumber, "#")} · {question.patientName}
                </DialogTitle>
                <DialogDescription>Pergunta do médico solicitante sobre o laudo.</DialogDescription>
              </DialogHeader>
              <ReportThread key={question.reportId} side="LABORATORIO" reportId={question.reportId} />
              <Button
                variant="outline"
                onClick={() => {
                  setQuestion(null)
                  onOpenOrder(question.orderId)
                }}
              >
                Abrir ficha
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  )
}
