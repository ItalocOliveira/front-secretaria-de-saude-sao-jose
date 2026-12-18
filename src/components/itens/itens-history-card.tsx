import { useState } from "react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { HistoryIcon, RefreshCwIcon } from "lucide-react"

import type { PaginationInfo } from "@/api/pagination"
import { MOVEMENT_TYPE_BADGE, MOVEMENT_TYPE_LABEL, MOVEMENT_TYPE_LIST, type MovementType } from "@/lib/itens"
import { useAllItemMovements } from "@/hooks/use-itens"
import { ItemTypeIcon } from "@/components/itens/item-type-icon"
import { ListPagination } from "@/components/list-pagination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { NativeSelect } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 20
const ALL = "ALL"

function formatDateTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : format(date, "dd/MM/yyyy HH:mm", { locale: ptBR })
}

/**
 * Histórico geral do almoxarifado: as movimentações de todos os produtos, da mais recente para a mais
 * antiga. A API não tem endpoint próprio, então o extrato de cada item é reunido (todas as páginas de
 * `GET /itens`) e filtrado/paginado aqui.
 */
export function ItensHistoryCard() {
  const { data, isPending, isFetching, error, refetch } = useAllItemMovements()
  const [page, setPage] = useState(1)
  const [itemId, setItemId] = useState(ALL)
  const [type, setType] = useState<MovementType | typeof ALL>(ALL)

  const products = data === undefined ? [] : [...new Map(data.map((row) => [row.itemId, row.itemName])).entries()]
  const rows = (data ?? []).filter(
    (row) => (itemId === ALL || row.itemId === itemId) && (type === ALL || row.movementType === type)
  )
  const totalPages = Math.max(Math.ceil(rows.length / PAGE_SIZE), 1)
  const current = Math.min(page, totalPages)
  const pagination: PaginationInfo = { page: current, pageSize: PAGE_SIZE, total: rows.length, totalPages }
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Histórico de movimentações
          {data === undefined ? null : <Badge variant="secondary">{rows.length}</Badge>}
        </CardTitle>
        <CardAction>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Atualizar histórico"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCwIcon className={cn(isFetching && "animate-spin")} />
          </Button>
        </CardAction>
        <div className="flex flex-wrap gap-2 pt-2">
          <NativeSelect
            aria-label="Filtrar por produto"
            value={itemId}
            onChange={(event) => {
              setItemId(event.target.value)
              setPage(1)
            }}
          >
            <option value={ALL}>Todos os produtos</option>
            {products.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Filtrar por operação"
            value={type}
            onChange={(event) => {
              setType(event.target.value as MovementType | typeof ALL)
              setPage(1)
            }}
          >
            <option value={ALL}>Entradas e saídas</option>
            {MOVEMENT_TYPE_LIST.map((option) => (
              <option key={option} value={option}>
                {MOVEMENT_TYPE_LABEL[option]}s
              </option>
            ))}
          </NativeSelect>
        </div>
      </CardHeader>

      <CardContent className="px-0">
        {error === null ? null : (
          <div className="px-4">
            <Alert variant="destructive">
              <AlertTitle>Não foi possível carregar o histórico</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          </div>
        )}

        {isPending ? (
          <div className="flex flex-col gap-2 px-4">
            {Array.from({ length: 8 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        ) : null}

        {data !== undefined && rows.length === 0 ? (
          <div className="px-4">
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <HistoryIcon />
                </EmptyMedia>
                <EmptyTitle>Nenhuma movimentação</EmptyTitle>
                <EmptyDescription>
                  {data.length === 0
                    ? "Ainda não há entradas nem saídas registradas."
                    : "Nenhuma movimentação com esses filtros."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : null}

        {visible.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Quando</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead>Operação</TableHead>
                  <TableHead>Origem / destino</TableHead>
                  <TableHead className="pr-4">Descrição</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={`${row.itemId}-${row.id}`}>
                    <TableCell className="pl-4 whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatDateTime(row.dateTime)}
                    </TableCell>
                    <TableCell className="max-w-64 font-medium">
                      <span className="flex items-center gap-2">
                        <ItemTypeIcon type={row.itemType} className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate" title={row.itemName}>
                          {row.itemName}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={MOVEMENT_TYPE_BADGE[row.movementType]} className="tabular-nums">
                        {MOVEMENT_TYPE_LABEL[row.movementType]} · {row.amount}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-48 text-muted-foreground">
                      <span className="block truncate" title={row.destination}>
                        {row.destination || "—"}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-96 pr-4 text-muted-foreground">
                      <span className="block truncate" title={row.description}>
                        {row.description || "—"}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}

        {rows.length > 0 ? (
          <ListPagination pagination={pagination} label="movimentações" onPageChange={setPage} />
        ) : null}
      </CardContent>
    </Card>
  )
}
