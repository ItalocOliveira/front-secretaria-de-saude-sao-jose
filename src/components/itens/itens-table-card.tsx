import { useState, type ReactNode } from "react"
import { EyeIcon, PackageSearchIcon, PencilIcon } from "lucide-react"

import type { ItemDto } from "@/api/itens"
import type { PaginationInfo } from "@/api/pagination"
import { cn } from "@/lib/utils"
import {
  ITEM_STATUS_BADGE,
  ITEM_STATUS_LABEL,
  ITEM_TYPE_LABEL,
  STOCK_SITUATION_BADGE,
  STOCK_SITUATION_LABEL,
  stockSituation,
  summarizeItemPeriod,
} from "@/lib/itens"
import { ItemDeleteAlert } from "@/components/itens/item-delete-alert"
import { ItemDetailsDialog } from "@/components/itens/item-details-dialog"
import { ItemEditDialog } from "@/components/itens/item-edit-dialog"
import { ItemTypeIcon } from "@/components/itens/item-type-icon"
import { ListPagination } from "@/components/list-pagination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const SKELETON_ROWS = 8

const MOVEMENT_DATE_FORMAT = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" })

function formatMovementDate(iso: string) {
  return MOVEMENT_DATE_FORMAT.format(new Date(iso))
}

/**
 * Visão geral do estoque em linhas compactas (a foto fica só no detalhe). Saldo anterior,
 * entradas e saídas saem do histórico de cada item no período escolhido. Detalhe/extrato ficam
 * em `ItemDetailsDialog`.
 */
export function ItensTableCard({
  itens,
  pagination,
  onPageChange,
  isPending,
  isFetching,
  onRefresh,
  error,
  isSearching = false,
  toolbar,
  defaultSelectedId = null,
  period,
}: {
  /** Uma página de `GET /itens`. */
  itens: ItemDto[]
  pagination: PaginationInfo | undefined
  onPageChange: (page: number) => void
  isPending: boolean
  isFetching: boolean
  onRefresh: () => void
  error: Error | null
  /** Muda o texto do estado vazio ("nenhum encontrado" em vez de "nenhum cadastrado"). */
  isSearching?: boolean
  toolbar?: ReactNode
  /** Item cujo detalhe abre assim que aparecer na página (vindo do sino). Lido só na montagem. */
  defaultSelectedId?: string | null
  /** Período das colunas de saldo anterior, entradas e saídas (`resolveItemPeriod`). */
  period: { start: Date; end: Date; endsNow: boolean }
}) {
  const [selectedId, setSelectedId] = useState<string | null>(defaultSelectedId)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Deriva dos `itens` atuais em vez de guardar o objeto no state: assim o
  // dialog aberto reflete o histórico mais recente depois de qualquer
  // invalidação (criar movimento, editar, etc.), sem precisar de useEffect.
  const selected = itens.find((item) => item.id === selectedId) ?? null
  const editing = itens.find((item) => item.id === editingId) ?? null
  const deleting = itens.find((item) => item.id === deletingId) ?? null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Produtos cadastrados
          {pagination === undefined ? null : <Badge variant="secondary">{pagination.total}</Badge>}
        </CardTitle>
        {toolbar === undefined ? null : <div className="pt-2">{toolbar}</div>}
      </CardHeader>

      <CardContent className="px-0">
        {error !== null ? (
          <div className="px-4">
            <Alert variant="destructive">
              <AlertTitle>Não foi possível carregar os produtos</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          </div>
        ) : null}

        {isPending ? (
          <div className="flex flex-col gap-2 px-4">
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        ) : null}

        {!isPending && error === null && itens.length === 0 ? (
          <div className="px-4">
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <PackageSearchIcon />
                </EmptyMedia>
                <EmptyTitle>{isSearching ? "Nenhum produto encontrado" : "Nenhum produto cadastrado"}</EmptyTitle>
                <EmptyDescription>
                  {isSearching ? "Nenhum produto com esses filtros." : 'Cadastre o primeiro produto em "Novo produto".'}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : null}

        {itens.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Produto</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Saldo anterior</TableHead>
                  <TableHead className="text-right">Entradas</TableHead>
                  <TableHead className="text-right">Saídas</TableHead>
                  <TableHead className="text-right">{period.endsNow ? "Saldo atual" : "Saldo no fim"}</TableHead>
                  <TableHead className="text-right">Mínimo</TableHead>
                  <TableHead>Estoque</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>Última movimentação</TableHead>
                  <TableHead className="pr-4 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itens.map((item) => {
                  const summary = summarizeItemPeriod(item, period)
                  // Situação do estoque é sempre a de hoje (é o que o sino alerta).
                  const situation = stockSituation(item)
                  return (
                    <TableRow key={item.id} className="cursor-pointer" onClick={() => setSelectedId(item.id)}>
                      <TableCell className="max-w-64 pl-4 font-medium">
                        <span className="block truncate" title={item.name}>
                          {item.name}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        <span className="flex items-center gap-2">
                          <ItemTypeIcon type={item.type} className="size-4 shrink-0" />
                          {ITEM_TYPE_LABEL[item.type]}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {summary.previous}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right tabular-nums",
                          summary.entries > 0 ? "text-success-soft" : "text-muted-foreground"
                        )}
                      >
                        {summary.entries > 0 ? `+${summary.entries}` : 0}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right tabular-nums",
                          summary.outputs > 0 ? "text-destructive-soft" : "text-muted-foreground"
                        )}
                      >
                        {summary.outputs > 0 ? `−${summary.outputs}` : 0}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{summary.current}</TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {item.min_amount > 0 ? item.min_amount : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={STOCK_SITUATION_BADGE[situation]}>{STOCK_SITUATION_LABEL[situation]}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={ITEM_STATUS_BADGE[item.status]}>{ITEM_STATUS_LABEL[item.status]}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground tabular-nums">
                        {summary.lastMovementAt === null ? "—" : formatMovementDate(summary.lastMovementAt)}
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex justify-end">
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Ver detalhes de ${item.name}`}
                                  onClick={() => setSelectedId(item.id)}
                                >
                                  <EyeIcon />
                                </Button>
                              }
                            />
                            <TooltipContent>Ver detalhes</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Editar ${item.name}`}
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    setEditingId(item.id)
                                  }}
                                >
                                  <PencilIcon />
                                </Button>
                              }
                            />
                            <TooltipContent>Editar</TooltipContent>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        ) : null}

        {pagination !== undefined && pagination.total > 0 ? (
          <ListPagination pagination={pagination} label="produtos" onPageChange={onPageChange} />
        ) : null}
      </CardContent>

      <ItemDetailsDialog
        item={selected}
        onOpenChange={(open) => (open ? null : setSelectedId(null))}
        onEdit={(item) => {
          setSelectedId(null)
          setEditingId(item.id)
        }}
        onDelete={(item) => {
          setSelectedId(null)
          setDeletingId(item.id)
        }}
        onRefresh={onRefresh}
        isRefreshing={isFetching}
      />
      <ItemEditDialog
        item={editing}
        onOpenChange={(open) => (open ? null : setEditingId(null))}
        onMoveStock={(item) => setSelectedId(item.id)}
      />
      <ItemDeleteAlert item={deleting} onOpenChange={(open) => (open ? null : setDeletingId(null))} />
    </Card>
  )
}
