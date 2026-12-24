import { useState } from "react"
import { ArrowDownToLineIcon, ArrowUpFromLineIcon, EyeIcon, PencilIcon, Trash2Icon, PlusIcon } from "lucide-react"

import type { LabStockItem } from "@/api/laboratory"
import { MAX_NAME_LENGTH } from "@/lib/field-limits"
import {
  LAB_MAX_AMOUNT,
  LAB_OPERATION_LABEL,
  formatDayLab,
  formatInstant,
  nowInFortaleza,
  type LabStockOperation,
} from "@/lib/laboratory"
import {
  useCreateLabStockItem,
  useDeleteLabStockItem,
  useEditLabStockItem,
  useLabStock,
  useLabStockHistory,
  useMoveLabStock,
  useUpdateLabStockItem,
} from "@/hooks/use-laboratory"
import { ListPagination } from "@/components/list-pagination"
import { MutationError } from "@/components/laboratory/mutation-error"
import { useLabAccess } from "@/hooks/use-laboratory-access"
import { StockStats } from "@/components/laboratory/stock-stats"
import { LabStockItemDialog } from "@/components/laboratory/stock-item-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { ConfirmButton } from "@/components/prontuario/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

const balanceOf = (item: LabStockItem) => item.labStock.lots.reduce((sum, lot) => sum + lot.amount, 0)

function ItemDialog({
  item,
  open,
  onOpenChange,
}: {
  /** `null` com `open` = insumo novo. */
  item: LabStockItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [values, setValues] = useState<{ name: string; unit: string; shelf: string; minimum: string } | null>(null)
  const create = useCreateLabStockItem()
  const update = useUpdateLabStockItem()
  const edit = useEditLabStockItem()
  const { manage } = useLabAccess()
  const current = values ?? {
    name: item?.name ?? "",
    unit: item?.labStock.unit ?? "",
    shelf: item?.labStock.shelf ?? "",
    minimum: String(item?.labStock.minimum ?? 0),
  }
  const patch = (partial: Partial<typeof current>) => setValues({ ...current, ...partial })
  const pending = create.isPending || update.isPending || edit.isPending
  const nameEditable = item === null || manage

  const close = () => {
    create.reset()
    update.reset()
    edit.reset()
    setValues(null)
    onOpenChange(false)
  }

  const submit = () => {
    const settings = { unit: current.unit.trim(), shelf: current.shelf.trim(), minimum: Number(current.minimum) }
    const done = (message: string) => {
      toast.add({ title: message })
      close()
    }
    if (item === null) {
      create.mutate({ name: current.name.trim(), ...settings }, { onSuccess: () => done("Insumo cadastrado") })
    } else if (manage) {
      edit.mutate(
        { id: item.id, name: current.name.trim(), ...settings },
        { onSuccess: () => done("Insumo atualizado") }
      )
    } else {
      update.mutate({ id: item.id, ...settings }, { onSuccess: () => done("Insumo atualizado") })
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{item === null ? "Novo insumo" : `Editar ${item.name}`}</DialogTitle>
        </DialogHeader>
        <MutationError error={create.error ?? update.error ?? edit.error} title="Não foi possível salvar" />
        <FieldGroup>
          {nameEditable ? (
            <Field>
              <FieldLabel htmlFor="lab-insumo-nome">Nome</FieldLabel>
              <Input
                id="lab-insumo-nome"
                maxLength={MAX_NAME_LENGTH}
                value={current.name}
                onChange={(event) => patch({ name: event.target.value })}
              />
              {item === null ? (
                <FieldDescription>O saldo começa zerado: só entradas e saídas o alteram.</FieldDescription>
              ) : null}
            </Field>
          ) : null}
          <div className="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="lab-insumo-unidade">Unidade</FieldLabel>
              <Input
                id="lab-insumo-unidade"
                placeholder="caixa, frasco…"
                value={current.unit}
                onChange={(event) => patch({ unit: event.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="lab-insumo-prateleira">Prateleira</FieldLabel>
              <Input
                id="lab-insumo-prateleira"
                value={current.shelf}
                onChange={(event) => patch({ shelf: event.target.value })}
              />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="lab-insumo-minimo">Estoque mínimo</FieldLabel>
            <Input
              id="lab-insumo-minimo"
              type="number"
              min={0}
              max={LAB_MAX_AMOUNT}
              step={1}
              value={current.minimum}
              onChange={(event) => patch({ minimum: event.target.value })}
            />
            <FieldDescription>Abaixo disso o insumo aparece como estoque baixo. 0 = sem alerta.</FieldDescription>
          </Field>
        </FieldGroup>
        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close}>
                Cancelar
              </Button>
            }
          />
          <Button disabled={pending || (nameEditable && current.name.trim() === "")} onClick={submit}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function MoveDialog({
  item,
  operation,
  onOpenChange,
}: {
  item: LabStockItem | null
  operation: LabStockOperation
  onOpenChange: (open: boolean) => void
}) {
  const [lot, setLot] = useState("")
  const [expiry, setExpiry] = useState("")
  const [amount, setAmount] = useState("1")
  const [destination, setDestination] = useState("")
  const [note, setNote] = useState("")
  const move = useMoveLabStock()
  const entry = operation === "ENTRADA"
  const lots = (item?.labStock.lots ?? []).filter((candidate) => entry || candidate.amount > 0)

  const close = () => {
    move.reset()
    setLot("")
    setExpiry("")
    setAmount("1")
    setDestination("")
    setNote("")
    onOpenChange(false)
  }

  return (
    <Dialog open={item !== null} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {LAB_OPERATION_LABEL[operation]} — {item?.name}
          </DialogTitle>
        </DialogHeader>
        <MutationError error={move.error} title="Não foi possível registrar" />
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="lab-mov-lote">Lote</FieldLabel>
            <Input
              id="lab-mov-lote"
              list="lab-mov-lotes"
              autoComplete="off"
              value={lot}
              onChange={(event) => setLot(event.target.value.toUpperCase())}
            />
            <datalist id="lab-mov-lotes">
              {lots.map((candidate) => (
                <option key={candidate.id} value={candidate.code}>
                  {candidate.amount} em estoque
                </option>
              ))}
            </datalist>
          </Field>
          {entry ? (
            <Field>
              <FieldLabel htmlFor="lab-mov-validade">Validade do lote</FieldLabel>
              <Input
                id="lab-mov-validade"
                type="date"
                min={nowInFortaleza().slice(0, 10)}
                value={expiry}
                onChange={(event) => setExpiry(event.target.value)}
              />
              <FieldDescription>Em lote já existente, precisa ser a mesma validade.</FieldDescription>
            </Field>
          ) : (
            <Field>
              <FieldLabel htmlFor="lab-mov-destino">Destino</FieldLabel>
              <Input
                id="lab-mov-destino"
                placeholder="Bancada, setor…"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
              />
              <FieldDescription>Opcional.</FieldDescription>
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="lab-mov-quantidade">Quantidade</FieldLabel>
            <Input
              id="lab-mov-quantidade"
              type="number"
              min={1}
              max={LAB_MAX_AMOUNT}
              step={1}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="lab-mov-obs">Observação</FieldLabel>
            <Textarea id="lab-mov-obs" rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
            <FieldDescription>Opcional.</FieldDescription>
          </Field>
        </FieldGroup>
        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close}>
                Cancelar
              </Button>
            }
          />
          <Button
            disabled={move.isPending || item === null || lot.trim() === "" || (entry && expiry === "")}
            onClick={() =>
              item === null
                ? undefined
                : move.mutate(
                    {
                      id: item.id,
                      operation,
                      code: lot.trim(),
                      expiry: entry ? expiry : null,
                      amount: Number(amount),
                      destination: !entry && destination.trim() !== "" ? destination.trim() : null,
                      note: note.trim() === "" ? null : note.trim(),
                    },
                    {
                      onSuccess: () => {
                        toast.add({ title: entry ? "Entrada registrada" : "Saída registrada" })
                        close()
                      },
                    }
                  )
            }
          >
            {move.isPending ? <Spinner data-icon="inline-start" /> : null}
            Registrar {LAB_OPERATION_LABEL[operation].toLowerCase()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ItemsList() {
  const { data, isPending, error } = useLabStock()
  const [editing, setEditing] = useState<LabStockItem | "new" | null>(null)
  const [moving, setMoving] = useState<{ item: LabStockItem; operation: LabStockOperation } | null>(null)
  const { manage: canManage } = useLabAccess()
  const remove = useDeleteLabStockItem()
  const [viewingId, setViewingId] = useState<string | null>(null)
  const { config: canConfig } = useLabAccess()
  const today = nowInFortaleza().slice(0, 10)
  // Derivado da lista atual: o diálogo aberto acompanha o saldo depois de cada movimentação.
  const viewing = data?.find((item) => item.id === viewingId) ?? null

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-3.5">
        <CardTitle className="text-base font-semibold">Insumos</CardTitle>
        {canConfig ? (
          <CardAction>
            <Button size="sm" onClick={() => setEditing("new")}>
              <PlusIcon data-icon="inline-start" />
              Novo insumo
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="px-0">
        {error === null ? null : (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>Não foi possível carregar o estoque</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          </div>
        )}
        {isPending ? <Skeleton className="m-4 h-32" /> : null}
        {data === undefined ? null : (
          <div className="overflow-x-auto">
            <Table className="min-w-200">
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="pl-5">Nº</TableHead>
                  <TableHead>Insumo</TableHead>
                  <TableHead>Saldo</TableHead>
                  <TableHead>Lotes</TableHead>
                  <TableHead className="pr-5 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((item) => {
                  const balance = balanceOf(item)
                  const low = item.labStock.minimum > 0 && balance < item.labStock.minimum
                  return (
                    <TableRow key={item.id} className="cursor-pointer" onClick={() => setViewingId(item.id)}>
                      <TableCell className="pl-5 tabular-nums">{item.protocol_number}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{item.name}</span>
                          <span className="text-[0.8125rem] text-muted-foreground">
                            {item.labStock.unit} · prateleira {item.labStock.shelf} · mínimo {item.labStock.minimum}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        <span className="flex items-center gap-2">
                          {balance}
                          {low ? <Badge variant="destructive">Estoque baixo</Badge> : null}
                        </span>
                      </TableCell>
                      <TableCell>
                        <ul className="flex flex-col gap-0.5 text-[0.8125rem] tabular-nums">
                          {item.labStock.lots
                            .filter((lot) => lot.amount > 0)
                            .map((lot) => (
                              <li key={lot.id} className="flex items-center gap-2">
                                {lot.code}: {lot.amount} · val. {formatDayLab(lot.expiry)}
                                {lot.expiry < today ? <Badge variant="destructive">Vencido</Badge> : null}
                              </li>
                            ))}
                        </ul>
                      </TableCell>
                      <TableCell className="pr-5">
                        <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                          <Button size="sm" variant="outline" onClick={() => setMoving({ item, operation: "ENTRADA" })}>
                            <ArrowDownToLineIcon data-icon="inline-start" />
                            Entrada
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setMoving({ item, operation: "SAIDA" })}>
                            <ArrowUpFromLineIcon data-icon="inline-start" />
                            Saída
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Ver histórico de ${item.name}`}
                            onClick={() => setViewingId(item.id)}
                          >
                            <EyeIcon />
                          </Button>
                          {canConfig ? (
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              aria-label={`Editar ${item.name}`}
                              onClick={() => setEditing(item)}
                            >
                              <PencilIcon />
                            </Button>
                          ) : null}
                          {canManage ? (
                            <ConfirmButton
                              trigger={
                                <Button
                                  size="icon-sm"
                                  variant="ghost"
                                  aria-label={`Excluir ${item.name}`}
                                  disabled={remove.isPending}
                                >
                                  <Trash2Icon />
                                </Button>
                              }
                              title={`Excluir ${item.name}?`}
                              description="Só dá para excluir um insumo sem nenhuma movimentação."
                              action="Excluir"
                              onConfirm={() =>
                                remove.mutate(item.id, {
                                  onSuccess: () => toast.add({ title: "Insumo excluído" }),
                                  onError: (error) =>
                                    toast.add({ title: "Não foi possível excluir", description: error.message }),
                                })
                              }
                            />
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <LabStockItemDialog
        item={viewing}
        onOpenChange={(open) => (open ? null : setViewingId(null))}
        onMove={(item, operation) => {
          setViewingId(null)
          setMoving({ item, operation })
        }}
        onEdit={
          canConfig
            ? (item) => {
                setViewingId(null)
                setEditing(item)
              }
            : undefined
        }
      />
      <ItemDialog
        key={editing === null || editing === "new" ? "new" : editing.id}
        item={editing === "new" ? null : editing}
        open={editing !== null}
        onOpenChange={(open) => (open ? null : setEditing(null))}
      />
      <MoveDialog
        key={moving === null ? "none" : `${moving.item.id}-${moving.operation}`}
        item={moving?.item ?? null}
        operation={moving?.operation ?? "ENTRADA"}
        onOpenChange={(open) => (open ? null : setMoving(null))}
      />
    </Card>
  )
}

function HistoryList() {
  const stock = useLabStock()
  const [page, setPage] = useState(1)
  const [item, setItem] = useState("")
  const { data, isPending, error } = useLabStockHistory({ page, pageSize: 10, item: item === "" ? null : item })

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-3.5">
        <CardTitle className="text-base font-semibold">Histórico de movimentações</CardTitle>
        <CardAction>
          <NativeSelect
            aria-label="Filtrar por insumo"
            value={item}
            onChange={(event) => {
              setItem(event.target.value)
              setPage(1)
            }}
          >
            <option value="">Todos os insumos</option>
            {(stock.data ?? []).map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name}
              </option>
            ))}
          </NativeSelect>
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        {error === null ? null : (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>Não foi possível carregar o histórico</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          </div>
        )}
        {isPending ? <Skeleton className="m-4 h-32" /> : null}
        {data === undefined ? null : data.data.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">Nenhuma movimentação registrada.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-180">
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="pl-5">Quando</TableHead>
                  <TableHead>Insumo</TableHead>
                  <TableHead>Lote</TableHead>
                  <TableHead>Operação</TableHead>
                  <TableHead>Quem</TableHead>
                  <TableHead className="pr-5">Detalhes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((movement) => (
                  <TableRow key={movement.id}>
                    <TableCell className="pl-5 tabular-nums">{formatInstant(movement.created_at)}</TableCell>
                    <TableCell>{movement.name}</TableCell>
                    <TableCell>{movement.lot}</TableCell>
                    <TableCell>
                      <Badge variant={movement.operation === "ENTRADA" ? "success" : "warning"}>
                        {LAB_OPERATION_LABEL[movement.operation]} · {movement.amount}
                      </Badge>
                    </TableCell>
                    <TableCell>{movement.actor}</TableCell>
                    <TableCell className="pr-5 text-[0.8125rem] text-muted-foreground">
                      {[movement.destination, movement.note].filter((part) => part !== null).join(" · ") || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {data !== undefined && data.pagination.total > 0 ? (
          <ListPagination pagination={data.pagination} label="movimentações" onPageChange={setPage} />
        ) : null}
      </CardContent>
    </Card>
  )
}

/** Estoque do laboratório (independente do almoxarifado): insumos com saldo por lote e histórico de movimentações. */
export function StockTab() {
  return (
    <div className="flex flex-col gap-4">
      <StockStats />
      <Tabs defaultValue="insumos">
        <TabsList>
          <TabsTrigger value="insumos">Insumos</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="insumos" className="pt-3">
          <ItemsList />
        </TabsContent>
        <TabsContent value="historico" className="pt-3">
          <HistoryList />
        </TabsContent>
      </Tabs>
    </div>
  )
}
