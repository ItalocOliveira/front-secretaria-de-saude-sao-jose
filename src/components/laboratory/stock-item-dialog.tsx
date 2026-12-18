import { useState } from "react"
import {
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HistoryIcon,
  PencilIcon,
  RefreshCwIcon,
} from "lucide-react"

import type { LabStockItem } from "@/api/laboratory"
import {
  LAB_OPERATION_LABEL,
  formatDayLab,
  formatInstant,
  nowInFortaleza,
  type LabStockOperation,
} from "@/lib/laboratory"
import { useLabStockHistory } from "@/hooks/use-laboratory"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 8

const balanceOf = (item: LabStockItem) => item.labStock.lots.reduce((sum, lot) => sum + lot.amount, 0)

/** Saldo, lotes e extrato do insumo. Separado do diálogo para recomeçar na página 1 a cada insumo aberto. */
function Body({ item, onMove }: { item: LabStockItem; onMove: (operation: LabStockOperation) => void }) {
  const [page, setPage] = useState(1)
  const { data, isPending, isFetching, error, refetch } = useLabStockHistory({
    page,
    pageSize: PAGE_SIZE,
    item: item.id,
  })
  const balance = balanceOf(item)
  const low = item.labStock.minimum > 0 && balance < item.labStock.minimum
  const today = nowInFortaleza().slice(0, 10)
  const lots = item.labStock.lots.filter((lot) => lot.amount > 0)

  return (
    <div className="-mx-4 flex min-h-0 flex-col gap-4 overflow-y-auto px-4">
      <div className="flex flex-col items-center gap-3 rounded-lg border bg-muted/50 py-4">
        <span className="text-sm text-muted-foreground">Saldo atual</span>
        <span className="font-heading text-4xl font-medium tabular-nums">{balance}</span>
        {item.labStock.minimum > 0 ? (
          <Badge variant={low ? "destructive" : "outline"} className="tabular-nums">
            {low ? "Abaixo do mínimo" : "Mínimo"} · {item.labStock.minimum}
          </Badge>
        ) : null}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => onMove("ENTRADA")}>
            <ArrowDownToLineIcon data-icon="inline-start" />
            Entrada
          </Button>
          <Button variant="outline" size="sm" onClick={() => onMove("SAIDA")}>
            <ArrowUpFromLineIcon data-icon="inline-start" />
            Saída
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Lotes em estoque</span>
        {lots.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum lote com saldo.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm tabular-nums">
            {lots.map((lot) => (
              <li key={lot.id} className="flex items-center gap-2">
                {lot.code}: {lot.amount} · val. {formatDayLab(lot.expiry)}
                {lot.expiry < today ? <Badge variant="destructive">Vencido</Badge> : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Extrato</span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Atualizar extrato"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCwIcon className={cn(isFetching && "animate-spin")} />
          </Button>
        </div>

        {error === null ? null : (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível carregar o extrato</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}
        {isPending ? <Skeleton className="h-24" /> : null}

        {data === undefined ? null : data.data.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HistoryIcon />
              </EmptyMedia>
              <EmptyTitle>Nenhuma movimentação</EmptyTitle>
              <EmptyDescription>Registre uma entrada ou saída para começar o extrato.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ItemGroup className="gap-2">
            {data.data.map((movement) => (
              <Item key={movement.id} variant="muted" size="sm">
                <ItemContent>
                  <ItemTitle className="justify-between">
                    <Badge variant={movement.operation === "ENTRADA" ? "success" : "warning"}>
                      {LAB_OPERATION_LABEL[movement.operation]}
                    </Badge>
                    <span className="tabular-nums">{movement.amount}</span>
                  </ItemTitle>
                  <ItemDescription>
                    Lote {movement.lot} · {movement.actor}
                    {[movement.destination, movement.note].filter((part) => part !== null).map((part) => ` · ${part}`)}
                  </ItemDescription>
                  <ItemDescription className="text-xs">{formatInstant(movement.created_at)}</ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
        )}

        {data !== undefined && data.pagination.totalPages > 1 ? (
          <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              <ChevronLeftIcon data-icon="inline-start" />
              Anterior
            </Button>
            <span className="tabular-nums">
              {data.pagination.page} de {data.pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage(page + 1)}
            >
              Próxima
              <ChevronRightIcon data-icon="inline-end" />
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Detalhe do insumo do laboratório: saldo, lotes e todo o histórico de movimentações dele. */
export function LabStockItemDialog({
  item,
  onOpenChange,
  onMove,
  onEdit,
}: {
  item: LabStockItem | null
  onOpenChange: (open: boolean) => void
  onMove: (item: LabStockItem, operation: LabStockOperation) => void
  /** Ausente quando o cargo não ajusta insumos (grupo Config). */
  onEdit?: (item: LabStockItem) => void
}) {
  return (
    <Dialog open={item !== null} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col overflow-hidden sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle>{item?.name ?? "Insumo"}</DialogTitle>
          <DialogDescription>
            {item === null
              ? null
              : `${item.labStock.unit} · prateleira ${item.labStock.shelf} · nº ${item.protocol_number}`}
          </DialogDescription>
        </DialogHeader>
        {item === null ? null : <Body key={item.id} item={item} onMove={(operation) => onMove(item, operation)} />}
        <DialogFooter>
          <DialogClose render={<Button variant="outline">Fechar</Button>} />
          {item === null || onEdit === undefined ? null : (
            <Button variant="outline" onClick={() => onEdit(item)}>
              <PencilIcon data-icon="inline-start" />
              Editar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
