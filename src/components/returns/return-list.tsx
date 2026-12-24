import { useState } from "react"

import type { ReturnListParams, ReturnSide, ReturnStatus } from "@/api/returns"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useReturns } from "@/hooks/use-returns"
import { formatProntuarioInstant } from "@/lib/prontuario"
import { RETURN_STATUS_BADGE, RETURN_STATUS_LABEL, suggestedPeriod, returnPlace } from "@/lib/returns"
import { ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { ReturnDetailDialog } from "@/components/returns/return-detail-dialog"
import { ListPagination } from "@/components/list-pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

/**
 * Lista de retornos. Com `status` fixo (a fila sem horário) ou `day` (agenda do dia), os filtros correspondentes
 * somem.
 */
export function ReturnList({ side, status, day }: { side: ReturnSide; status?: ReturnStatus; day?: string }) {
  const [search, setSearch] = useState("")
  const [chosen, setChosen] = useState<ReturnStatus | "">("")
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null)
  const debounced = useDebouncedValue(search.trim())

  const params: ReturnListParams = {
    page,
    pageSize: 20,
    search: debounced || undefined,
    status: status ?? (chosen || undefined),
    from: day,
    to: day,
  }
  const list = useReturns(side, params)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <Field className="w-full sm:w-72">
          <FieldLabel htmlFor="retornos-paciente">Paciente</FieldLabel>
          <Input
            id="retornos-paciente"
            autoComplete="off"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
        </Field>
        {status === undefined && day === undefined ? (
          <Field className="w-full sm:w-56">
            <FieldLabel htmlFor="retornos-situacao">Situação</FieldLabel>
            <NativeSelect
              id="retornos-situacao"
              className="w-full"
              value={chosen}
              onChange={(event) => {
                setChosen(event.target.value as ReturnStatus | "")
                setPage(1)
              }}
            >
              <NativeSelectOption value="">Todas</NativeSelectOption>
              {Object.entries(RETURN_STATUS_LABEL).map(([value, label]) => (
                <NativeSelectOption key={value} value={value}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        ) : null}
      </div>

      <ErrorAlert error={list.error} title="Não foi possível carregar os retornos" />

      <Card>
        <CardContent>
          {list.data === undefined ? (
            list.error === null ? (
              <ListSkeleton />
            ) : null
          ) : list.data.data.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Nenhum retorno</EmptyTitle>
                <EmptyDescription>Não há retorno com esses filtros.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Paciente</TableHead>
                  <TableHead>{side === "MEDICO" ? "Local" : "Médico"}</TableHead>
                  <TableHead>Período sugerido</TableHead>
                  <TableHead>Horário</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.data.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.patient.name}</TableCell>
                    <TableCell>{side === "MEDICO" ? returnPlace(item) : item.doctorName}</TableCell>
                    <TableCell className="tabular-nums">{suggestedPeriod(item)}</TableCell>
                    <TableCell className="tabular-nums">{formatProntuarioInstant(item.scheduledAt)}</TableCell>
                    <TableCell>
                      <Badge variant={RETURN_STATUS_BADGE[item.status]}>{RETURN_STATUS_LABEL[item.status]}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setTarget({ id: item.id, name: item.patient.name })}
                      >
                        Abrir
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {list.data === undefined ? null : (
          <ListPagination pagination={list.data.pagination} label="retornos" onPageChange={setPage} />
        )}
      </Card>

      <ReturnDetailDialog target={target} side={side} onClose={() => setTarget(null)} />
    </div>
  )
}
