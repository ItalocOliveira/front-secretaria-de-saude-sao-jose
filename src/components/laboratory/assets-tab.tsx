import { useState } from "react"
import { PencilIcon, PlusIcon, Trash2Icon, WrenchIcon } from "lucide-react"

import type { LabAsset } from "@/api/laboratory"
import { MAX_NAME_LENGTH } from "@/lib/field-limits"
import { formatSlot, nowInFortaleza } from "@/lib/laboratory"
import {
  useCreateLabAsset,
  useDeleteLabAsset,
  useEditLabAsset,
  useFinishLabAssetRepair,
  useLabAssets,
  useLabStock,
  useLinkLabAssetSupply,
  useStartLabAssetRepair,
} from "@/hooks/use-laboratory"
import { MutationError } from "@/components/laboratory/mutation-error"
import { ConfirmButton } from "@/components/prontuario/shared"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { useLabAccess } from "@/hooks/use-laboratory-access"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

function AssetDialog({
  asset,
  open,
  onOpenChange,
}: {
  /** `null` = equipamento novo. */
  asset: LabAsset | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [name, setName] = useState(asset?.name ?? "")
  const [sector, setSector] = useState(asset?.sector ?? "")
  const [code, setCode] = useState(asset?.code ?? "")
  const create = useCreateLabAsset()
  const edit = useEditLabAsset()
  const pending = create.isPending || edit.isPending

  const close = () => {
    create.reset()
    edit.reset()
    setName("")
    setSector("")
    setCode("")
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{asset === null ? "Novo equipamento" : `Editar ${asset.name}`}</DialogTitle>
        </DialogHeader>
        <MutationError error={create.error ?? edit.error} title="Não foi possível salvar" />
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="lab-eq-nome">Nome</FieldLabel>
            <Input
              id="lab-eq-nome"
              maxLength={MAX_NAME_LENGTH}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="lab-eq-setor">Setor</FieldLabel>
              <Input id="lab-eq-setor" value={sector} onChange={(event) => setSector(event.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="lab-eq-codigo">Código</FieldLabel>
              <Input id="lab-eq-codigo" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} />
              <FieldDescription>Único no município.</FieldDescription>
            </Field>
          </div>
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
            disabled={pending || name.trim() === "" || sector.trim() === "" || code.trim() === ""}
            onClick={() => {
              const values = { name: name.trim(), sector: sector.trim(), code: code.trim() }
              const done = (title: string) => {
                toast.add({ title })
                close()
              }
              if (asset === null) create.mutate(values, { onSuccess: () => done("Equipamento cadastrado") })
              else edit.mutate({ id: asset.id, ...values }, { onSuccess: () => done("Equipamento atualizado") })
            }}
          >
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {asset === null ? "Cadastrar" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RepairDialog({ asset, onOpenChange }: { asset: LabAsset | null; onOpenChange: (open: boolean) => void }) {
  const [owner, setOwner] = useState("")
  const [notes, setNotes] = useState("")
  const [started, setStarted] = useState("")
  const [expected, setExpected] = useState("")
  const repair = useStartLabAssetRepair()

  const close = () => {
    repair.reset()
    setOwner("")
    setNotes("")
    setStarted("")
    setExpected("")
    onOpenChange(false)
  }

  return (
    <Dialog open={asset !== null} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manutenção — {asset?.name}</DialogTitle>
        </DialogHeader>
        <MutationError error={repair.error} title="Não foi possível registrar a manutenção" />
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="lab-man-resp">Responsável (oficina ou técnico)</FieldLabel>
            <Input id="lab-man-resp" value={owner} onChange={(event) => setOwner(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="lab-man-motivo">Motivo</FieldLabel>
            <Textarea id="lab-man-motivo" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="lab-man-inicio">Início</FieldLabel>
              <Input
                id="lab-man-inicio"
                type="datetime-local"
                max={nowInFortaleza()}
                value={started}
                onChange={(event) => setStarted(event.target.value)}
              />
              <FieldDescription>Já aconteceu (passado).</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="lab-man-previsao">Previsão de volta</FieldLabel>
              <Input
                id="lab-man-previsao"
                type="datetime-local"
                value={expected}
                onChange={(event) => setExpected(event.target.value)}
              />
              <FieldDescription>Opcional.</FieldDescription>
            </Field>
          </div>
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
            disabled={
              repair.isPending || asset === null || owner.trim() === "" || notes.trim() === "" || started === ""
            }
            onClick={() =>
              asset === null
                ? undefined
                : repair.mutate(
                    {
                      id: asset.id,
                      owner: owner.trim(),
                      notes: notes.trim(),
                      started,
                      expected: expected === "" ? null : expected,
                    },
                    {
                      onSuccess: () => {
                        toast.add({ title: "Manutenção registrada" })
                        close()
                      },
                    }
                  )
            }
          >
            {repair.isPending ? <Spinner data-icon="inline-start" /> : <WrenchIcon data-icon="inline-start" />}
            Registrar manutenção
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AssetCard({
  asset,
  onRepair,
  onEdit,
}: {
  asset: LabAsset
  onRepair: (asset: LabAsset) => void
  onEdit: (asset: LabAsset) => void
}) {
  const { manage: canManage } = useLabAccess()
  const remove = useDeleteLabAsset()
  const stock = useLabStock()
  const link = useLinkLabAssetSupply()
  const finish = useFinishLabAssetRepair()
  const { reports: canWrite } = useLabAccess()
  const open = asset.services.find((service) => service.finished === null)
  const linked = new Set(asset.supplies.map((supply) => supply.item_id))

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base font-semibold">
          {asset.name}
          <Badge variant="outline">{asset.code}</Badge>
          {open === undefined ? (
            <Badge variant="success">Em operação</Badge>
          ) : (
            <Badge variant="warning">Em manutenção</Badge>
          )}
        </CardTitle>
        <CardDescription>Setor: {asset.sector}</CardDescription>
        {canWrite || canManage ? (
          <CardAction className="flex items-center gap-1">
            {!canWrite ? null : open === undefined ? (
              <Button size="sm" variant="outline" onClick={() => onRepair(asset)}>
                <WrenchIcon data-icon="inline-start" />
                Registrar manutenção
              </Button>
            ) : (
              <Button
                size="sm"
                disabled={finish.isPending}
                onClick={() =>
                  finish.mutate(open.id, { onSuccess: () => toast.add({ title: "Equipamento de volta à operação" }) })
                }
              >
                {finish.isPending ? <Spinner data-icon="inline-start" /> : null}
                Encerrar manutenção
              </Button>
            )}
            {canManage ? (
              <>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Editar ${asset.name}`}
                  onClick={() => onEdit(asset)}
                >
                  <PencilIcon />
                </Button>
                <ConfirmButton
                  trigger={
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Excluir ${asset.name}`}
                      disabled={remove.isPending}
                    >
                      <Trash2Icon />
                    </Button>
                  }
                  title={`Excluir ${asset.name}?`}
                  description="Só dá para excluir um equipamento sem nenhuma manutenção registrada."
                  action="Excluir"
                  onConfirm={() =>
                    remove.mutate(asset.id, {
                      onSuccess: () => toast.add({ title: "Equipamento excluído" }),
                      onError: (error) => toast.add({ title: "Não foi possível excluir", description: error.message }),
                    })
                  }
                />
              </>
            ) : null}
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <MutationError error={link.error ?? finish.error} title="Não foi possível concluir" />

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Insumos usados neste equipamento</h3>
          {(stock.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Cadastre insumos no estoque para ligá-los aqui.</p>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {(stock.data ?? []).map((item) => (
                <label key={item.id} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={linked.has(item.id)}
                    disabled={!canWrite || link.isPending}
                    onCheckedChange={(checked) => link.mutate({ id: asset.id, itemId: item.id, linked: checked })}
                  />
                  {item.name}
                </label>
              ))}
            </div>
          )}
        </section>

        {asset.services.length === 0 ? null : (
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">Histórico de manutenções</h3>
            <ul className="flex flex-col gap-2 text-sm">
              {asset.services.map((service) => (
                <li key={service.id} className="flex flex-col rounded-lg border px-3 py-2">
                  <span className="font-medium tabular-nums">
                    {formatSlot(service.started)} →{" "}
                    {service.finished === null ? "em aberto" : formatSlot(service.finished)}
                  </span>
                  <span className="text-muted-foreground">
                    {service.owner} · {service.notes}
                    {service.expected === null || service.finished !== null
                      ? ""
                      : ` · previsão ${formatSlot(service.expected)}`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </CardContent>
    </Card>
  )
}

/** Equipamentos do laboratório: cadastro, insumos usados em cada um e histórico de manutenções. */
export function AssetsTab() {
  const { data, isPending, error } = useLabAssets()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<LabAsset | null>(null)
  const [repairing, setRepairing] = useState<LabAsset | null>(null)
  const { reports: canWrite } = useLabAccess()

  return (
    <div className="flex flex-col gap-4">
      {canWrite ? (
        <div className="flex justify-end">
          <Button size="sm" onClick={() => setCreating(true)}>
            <PlusIcon data-icon="inline-start" />
            Novo equipamento
          </Button>
        </div>
      ) : null}

      {error === null ? null : (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível carregar os equipamentos</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      {isPending ? <Skeleton className="h-40 w-full" /> : null}
      {data !== undefined && data.length === 0 ? (
        <Empty className="py-14">
          <EmptyHeader>
            <EmptyTitle>Nenhum equipamento cadastrado</EmptyTitle>
            <EmptyDescription>Cadastre o primeiro equipamento do laboratório.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : null}
      {(data ?? []).map((asset) => (
        <AssetCard key={asset.id} asset={asset} onRepair={setRepairing} onEdit={setEditing} />
      ))}

      <AssetDialog
        key={editing?.id ?? "new"}
        asset={editing}
        open={creating || editing !== null}
        onOpenChange={(open) => {
          if (open) return
          setCreating(false)
          setEditing(null)
        }}
      />
      <RepairDialog
        key={repairing?.id ?? "none"}
        asset={repairing}
        onOpenChange={(open) => (open ? null : setRepairing(null))}
      />
    </div>
  )
}
