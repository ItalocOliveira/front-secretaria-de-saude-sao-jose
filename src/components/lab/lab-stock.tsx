import { MovementTable } from "@/components/lab/movement-table"
import { Quantity, LabSelect, PanelTitle } from "@/components/lab/lab-controls"
import { Settings2Icon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Metrics } from "@/components/lab/lab-metrics"
import { ListPagination } from "@/components/list-pagination"
import { Dialog, DialogContent, DialogTitle, DialogHeader, DialogDescription } from "@/components/ui/dialog"
import { useHistory } from "@/hooks/use-lab-flow"
import {
  BoxIcon,
  HistoryIcon,
  PlusIcon,
  ArrowLeftRightIcon,
  EyeIcon,
  MapPinIcon,
  RefrigeratorIcon,
  FlaskConicalIcon,
  ScanLineIcon,
} from "lucide-react"
import { useState } from "react"
import { WrenchIcon, MicroscopeIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAction, useAssets, useSupplies } from "@/hooks/use-lab-flow"
import { date } from "@/lib/lab"
import type { StockItem, Equipment } from "@/api/lab-flow"
const formClass = "mt-3 grid items-end gap-3 text-sm sm:grid-cols-2 [&_label]:grid [&_label]:gap-1.5"
const ops: Record<string, string> = {
  ENTRADA: "Entrada",
  SAIDA: "Saída",
}

const clean = (value: string) => value.trim().toLocaleLowerCase("pt-BR")
function StockField({
  title,
  name,
  values,
  initial = "",
  limit = 150,
  hint,
}: {
  title: string
  name: string
  values: string[]
  initial?: string
  limit?: number
  hint: string
}) {
  const [value, setValue] = useState(initial)
  const suggestions = [...new Set(values)]
    .filter((v) => v.length <= limit && clean(v) !== clean(value) && clean(v).includes(clean(value)))
    .slice(0, 5)
  return (
    <div className="grid min-w-0 gap-2">
      <label>
        {title}
        <Input
          name={name}
          required
          pattern=".*\S.*"
          value={value}
          placeholder={hint}
          maxLength={limit}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((v) => (
            <Button
              key={v}
              type="button"
              size="sm"
              variant="outline"
              className="max-w-full rounded-full text-xs"
              onClick={() => setValue(v)}
            >
              <span className="truncate">{v}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
function SupplyForm({
  item,
  done,
  saved,
  items,
  inspect,
}: {
  item?: StockItem
  done?: () => void
  saved?: () => void
  items: StockItem[]
  inspect?: (i: StockItem) => void
}) {
  const action = useAction()
  const [name, setName] = useState("")
  const match = !item && items.find((i) => clean(i.name) === clean(name))
  const stocks = items.map((i) => i.labStock)
  return (
    <form
      className="grid gap-4 text-sm [&_label]:grid [&_label]:gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (match || action.pending) return
        const form = new FormData(e.currentTarget)
        const field = (key: string) => String(form.get(key) ?? "").trim()
        action.run(
          item ? "stock" : "stock/new",
          {
            ...(item ? { id: item.id } : { name: name.trim() }),
            unit: field("unit"),
            shelf: field("shelf"),
            minimum: Number(form.get("minimum")),
          },
          saved
        )
      }}
    >
      {!item && (
        <label>
          Nome do insumo
          <Input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Informe o nome e a apresentação"
            required
            pattern=".*\S.*"
            maxLength={150}
          />
        </label>
      )}
      {match && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted p-3">
          Este insumo já está no laboratório.
          <Button type="button" variant="outline" size="sm" onClick={() => inspect?.(match)}>
            Consultar insumo
          </Button>
        </div>
      )}
      <StockField
        name="unit"
        title="Unidade de medida"
        initial={item?.labStock?.unit}
        limit={30}
        values={[
          ...stocks.map((i) => i.unit).filter((unit) => /\p{L}/u.test(unit)),
          "Unidade",
          "Caixa",
          "Frasco",
          "Kit",
          "Pacote",
        ]}
        hint="Escolha abaixo ou digite outra unidade"
      />
      <StockField
        name="shelf"
        title="Localização no laboratório"
        initial={item?.labStock?.shelf}
        limit={100}
        values={stocks.map((i) => i.shelf)}
        hint="Informe a sala, o armário ou a prateleira"
      />
      <div className="grid items-center gap-3 rounded-xl bg-muted/40 p-3 sm:grid-cols-2">
        <Quantity name="minimum" label="Estoque mínimo" min={0} max={1000000} initial={item?.labStock?.minimum ?? 0} />
        <p className="text-xs leading-relaxed text-muted-foreground">
          O alerta aparece quando o saldo disponível fica abaixo desse valor. Use 0 para desativar o alerta.
        </p>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
        {done && (
          <Button type="button" variant="outline" disabled={action.pending} onClick={done}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={action.pending || !!match}>
          <BoxIcon />
          {action.pending ? "Salvando…" : item ? "Salvar configuração" : "Cadastrar insumo"}
        </Button>
      </div>
    </form>
  )
}
function EquipmentForm({ machines, close, saved }: { machines: Equipment[]; close: () => void; saved: () => void }) {
  const [code, setCode] = useState("")
  const duplicate = machines.some((m) => clean(m.code) === clean(code))
  const action = useAction()
  return (
    <form
      className="grid gap-4 text-sm [&_label]:grid [&_label]:gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (duplicate || action.pending) return
        action.run("assets", Object.fromEntries(new FormData(e.currentTarget)), saved)
      }}
    >
      <StockField
        title="Nome do equipamento"
        name="name"
        values={machines.map((m) => m.name)}
        hint="Informe o nome do equipamento"
      />
      <label>
        Código patrimonial
        <Input
          name="code"
          placeholder="Digite ou leia a etiqueta patrimonial"
          required
          maxLength={50}
          pattern=".*\S.*"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-invalid={duplicate}
        />
      </label>
      {duplicate && (
        <p role="alert" className="text-destructive">
          Este código já está cadastrado no laboratório.
        </p>
      )}
      <StockField
        title="Setor do laboratório"
        name="sector"
        values={machines.map((m) => m.sector)}
        hint="Informe o setor responsável"
      />
      <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
        <Button type="button" variant="outline" onClick={close} disabled={action.pending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={duplicate || action.pending}>
          <MicroscopeIcon />
          {action.pending ? "Salvando…" : "Cadastrar equipamento"}
        </Button>
      </div>
    </form>
  )
}
function SupplyCard({ item, manager, items }: { item: StockItem; manager: boolean; items: StockItem[] }) {
  const action = useAction()
  const [op, setOp] = useState("ENTRADA")
  const [lot, setLot] = useState("")
  const stock = item.labStock
  const selected = stock.lots.find((l) => l.id === lot)
  const outgoing = op === "SAIDA"

  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })
  const total = stock.lots.reduce((sum, l) => sum + (l.expiry.slice(0, 10) >= today ? l.amount : 0), 0)
  return (
    <div className="min-w-0 space-y-3 text-sm">
      <div className="rounded-xl bg-muted/50 p-3">
        <strong>
          #{item.protocol_number} · {item.name}
        </strong>{" "}
        · {total} {stock.unit} · {stock.shelf}{" "}
        <span
          className={total === 0 || total < stock.minimum ? "font-semibold text-destructive" : "text-muted-foreground"}
        >
          {" "}
          · {total === 0 ? "Sem estoque" : total < stock.minimum ? "Estoque baixo" : "Normal"}
        </span>
      </div>
      {manager && (
        <details className="group/panel">
          <PanelTitle icon={<Settings2Icon />}>Editar configuração</PanelTitle>
          <SupplyForm item={item} items={items} />
        </details>
      )}
      <p className="my-3 text-muted-foreground">
        Mínimo {stock.minimum} {stock.unit}
      </p>
      {stock.lots.map((l) => {
        const expiry = l.expiry.slice(0, 10)
        const days = (Date.parse(expiry) - Date.parse(today)) / 86400000
        return (
          <p key={l.id} className="border-b py-2">
            Lote {l.code} · {l.amount} {stock.unit} · Validade {expiry.split("-").reverse().join("/")}{" "}
            {l.amount > 0 && days <= 30 && (
              <strong className="text-destructive">{days < 0 ? "Vencido" : "Vence em " + days + " dias"}</strong>
            )}
          </p>
        )
      })}
      <form
        className={formClass}
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const data = Object.fromEntries(new FormData(form))
          action.run(
            "stock/move",
            {
              ...data,
              operation: op,
              id: item.id,
              amount: Number(data.amount),
              ...(outgoing ? { code: selected?.code, expiry: selected?.expiry.slice(0, 10) } : {}),
            },
            () => {
              form.reset()
              setOp("ENTRADA")
              setLot("")
            }
          )
        }}
      >
        <div className="grid min-w-0 gap-1.5">
          <span>Movimentação</span>
          <LabSelect
            label="Movimentação"
            value={op}
            change={(v) => {
              setOp(v)
              setLot("")
            }}
            items={Object.entries(ops).map(([value, label]) => ({ value, label }))}
          />
        </div>
        {outgoing ? (
          <div className="grid min-w-0 gap-1.5">
            <span>Lote</span>
            <LabSelect
              label="Lote"
              placeholder="Selecione o lote"
              value={lot}
              change={setLot}
              items={stock.lots
                .filter((l) => l.amount > 0)
                .map((l) => ({ value: l.id, label: l.code + " · " + l.amount }))}
            />
          </div>
        ) : (
          <>
            <label>
              Lote
              <Input name="code" required maxLength={50} />
            </label>
            <label>
              Validade
              <Input name="expiry" type="date" min={today} required />
            </label>
          </>
        )}
        <Quantity label="Quantidade" name="amount" max={outgoing ? selected?.amount : undefined} />
        <label>
          {outgoing ? "Destino" : "Origem"}
          <Input name="destination" required maxLength={150} />
        </label>
        <label>
          Observações
          <Input name="note" maxLength={500} />
        </label>
        <Button type="submit" disabled={action.pending || (outgoing && !selected)}>
          Registrar movimentação
        </Button>
      </form>
    </div>
  )
}
function AssetCard({ asset, technical, items }: { asset: Equipment; technical: boolean; items: StockItem[] }) {
  const action = useAction()
  const last = asset.services[0]
  const active = last && !last.finished
  return (
    <article className="space-y-3 rounded-xl border bg-card p-4 text-sm">
      <AssetIdentity asset={asset} />
      <Badge variant={active ? "warning" : "success"}>{active ? "Em manutenção" : "Disponível"}</Badge>
      <details className="group/panel">
        <PanelTitle icon={<BoxIcon />}>Insumos vinculados ({asset.supplies.length})</PanelTitle>
        <div className="max-h-40 overflow-auto">
          {items
            .filter((i) => technical || asset.supplies.some((s) => s.item_id === i.id))
            .map((i) => (
              <label className="flex gap-2 py-1" key={i.id}>
                <input
                  type="checkbox"
                  checked={asset.supplies.some((s) => s.item_id === i.id)}
                  disabled={!technical || action.pending}
                  onChange={(e) =>
                    action.run("assets/supply", { id: asset.id, itemId: i.id, linked: e.target.checked })
                  }
                />
                {i.name}
              </label>
            ))}
        </div>
      </details>
      {technical &&
        (active ? (
          <Button disabled={action.pending} onClick={() => action.run("assets/return", { id: last.id })}>
            Confirmar retorno
          </Button>
        ) : (
          <details open className="group/panel">
            <PanelTitle icon={<WrenchIcon />}>Registrar manutenção</PanelTitle>
            <form
              className="mt-3 grid gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const data = Object.fromEntries(new FormData(e.currentTarget))
                if (!data.expected) delete data.expected
                action.run("assets/repair", { id: asset.id, ...data })
              }}
            >
              <label>
                Início
                <Input required name="started" type="datetime-local" />
              </label>
              <label>
                Responsável
                <Input required name="owner" maxLength={150} />
              </label>
              <label>
                Observações
                <Input name="notes" required maxLength={1000} />
              </label>
              <label>
                Previsão de retorno
                <Input name="expected" type="date" />
              </label>
              <Button disabled={action.pending} type="submit">
                Salvar manutenção
              </Button>
            </form>
          </details>
        ))}
      <details open className="group/panel">
        <PanelTitle icon={<HistoryIcon />}>Histórico ({asset.services.length})</PanelTitle>
        {asset.services.map((s) => (
          <div key={s.id} className="mt-2 border-t pt-2">
            {date(s.started)} · {s.owner}
            <p>{s.notes}</p>
            {s.expected && (
              <p>Previsão {new Date(s.expected).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>
            )}
            {s.finished && <p>Retorno {date(s.finished)}</p>}
          </div>
        ))}
      </details>
    </article>
  )
}
export function Stock({ manager, technical }: { manager: boolean; technical: boolean }) {
  const supplies = useSupplies(),
    assets = useAssets()
  const [tab, setTab] = useState("Equipamentos")
  const [filter, setFilter] = useState("")
  const [sector, setSector] = useState("")
  const [search, setSearch] = useState("")
  const [modal, show] = useState<"new" | "supply" | "move" | Equipment | StockItem | null>(null)
  const [page, setPage] = useState(1)
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [item, setItem] = useState("")
  const history = tab === "Movimentações"
  const equipment = tab === "Equipamentos"
  const machines = assets.data ?? []
  const all = supplies.data ?? []
  const unavailable = machines.filter(inRepair).length
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })
  const balance = (i: StockItem) =>
    i.labStock.lots.reduce((n, l) => (l.expiry.slice(0, 10) >= today ? n + l.amount : n), 0)
  const status = (i: StockItem) =>
    !balance(i) ? "Sem estoque" : balance(i) < i.labStock.minimum ? "Abaixo do mínimo" : "Normal"
  const low = (i: StockItem) => balance(i) < i.labStock.minimum
  const choices = [...new Set(equipment ? machines.map((a) => a.sector) : all.map((i) => i.labStock.shelf))].sort()
  const historyData = useHistory(
    { page, ...(item ? { item } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) },
    history
  )
  const matches = (v: string) => v.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
  const visible = machines.filter(
    (a) =>
      matches(a.name + " " + a.code) &&
      (!sector || a.sector === sector) &&
      (!filter || filter === (inRepair(a) ? "Em manutenção" : "Disponível"))
  )
  const rows = all.filter(
    (i) =>
      matches(i.name + " " + i.protocol_number) &&
      (!sector || sector === i.labStock.shelf) &&
      (!filter || (filter === "Baixo" ? low(i) : status(i) === filter))
  )
  function switchTab(value: string, condition = "") {
    setTab(value)
    setFilter(condition)
    setPage(1)
    setSearch("")
    setSector("")
    setItem("")
    setFrom("")
    setTo("")
  }
  const total = history ? (historyData.data?.total ?? 0) : rows.length
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">
          Almoxarifado do laboratório
        </h1>
        <div className="flex flex-wrap gap-2">
          {technical && (
            <Button variant={equipment ? "default" : "outline"} onClick={() => show("new")}>
              <PlusIcon />
              Novo equipamento
            </Button>
          )}
          {manager && (
            <Button variant={equipment ? "outline" : "default"} onClick={() => show("supply")}>
              <PlusIcon />
              Novo insumo
            </Button>
          )}
          {!equipment && (
            <Button variant="outline" disabled={!all.length} onClick={() => show("move")}>
              <ArrowLeftRightIcon />
              Registrar movimentação
            </Button>
          )}
        </div>
      </div>
      <Metrics
        active={history ? "" : equipment ? filter || "Equipamentos" : filter === "Baixo" ? filter : "Insumos"}
        items={[
          ["Equipamentos", "Equipamentos", assets.data?.length],
          ["Disponível", "Disponíveis", assets.data && machines.length - unavailable],
          ["Em manutenção", "Em manutenção", assets.data && unavailable],
          ["Insumos", "Insumos cadastrados", supplies.data && all.length],
          ["Baixo", "Abaixo do mínimo", supplies.data && all.filter(low).length],
        ]}
        select={(key) =>
          switchTab(
            ["Insumos", "Baixo"].includes(key) ? "Insumos" : "Equipamentos",
            ["Insumos", "Equipamentos"].includes(key) ? "" : key
          )
        }
      />
      <div className="flex flex-wrap gap-1 border-b">
        {["Equipamentos", "Insumos", "Movimentações"].map((title, i) => {
          const Icon = i === 0 ? MicroscopeIcon : i === 1 ? BoxIcon : ArrowLeftRightIcon
          return (
            <button
              type="button"
              key={title}
              className="flex cursor-pointer items-center gap-1.5 border-b-2 border-transparent px-2 py-2 text-sm font-medium text-muted-foreground aria-pressed:border-primary aria-pressed:text-primary"
              aria-pressed={title === tab}
              onClick={() => switchTab(title)}
            >
              <Icon className="size-4" />
              {title}
            </button>
          )
        })}
      </div>
      {[supplies.error, assets.error, history && historyData.error].map(
        (e, i) =>
          e && (
            <p key={i} role="alert">
              {e.message}
            </p>
          )
      )}
      <section className="@container min-w-0 space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          {history ? (
            <>
              <div className="grid min-w-0 flex-1 basis-52 gap-1 text-xs">
                Insumo
                <LabSelect
                  label="Insumo"
                  items={[
                    { value: "", label: "Todos os insumos" },
                    ...all.map((i) => ({ value: i.id, label: "#" + i.protocol_number + " · " + i.name })),
                  ]}
                  value={item}
                  change={(v) => {
                    setPage(1)
                    setItem(v)
                  }}
                />
              </div>
              <label className="grid gap-1 text-xs">
                De
                <Input
                  type="date"
                  max={to}
                  value={from}
                  onChange={(e) => {
                    setPage(1)
                    setFrom(e.target.value)
                  }}
                />
              </label>
              <label className="grid gap-1 text-xs">
                Até
                <Input
                  type="date"
                  min={from}
                  value={to}
                  onChange={(e) => {
                    setPage(1)
                    setTo(e.target.value)
                  }}
                />
              </label>
            </>
          ) : (
            <>
              <Input
                className="h-9 min-w-0 flex-1 basis-60"
                placeholder={equipment ? "Buscar equipamento ou patrimônio" : "Buscar insumo ou código"}
                aria-label="Buscar item"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
              />
              <LabSelect
                compact
                label="Localização"
                value={sector}
                change={(v) => {
                  setSector(v)
                  setPage(1)
                }}
                items={[
                  { value: "", label: equipment ? "Todos os setores" : "Todos os locais" },
                  ...choices.map((value) => ({ value, label: value })),
                ]}
              />
              <LabSelect
                compact
                label="Situação"
                value={filter}
                change={(v) => {
                  setFilter(v)
                  setPage(1)
                }}
                items={[
                  { value: "", label: "Todas as situações" },
                  ...(equipment
                    ? ["Disponível", "Em manutenção"]
                    : ["Normal", "Abaixo do mínimo", "Sem estoque", "Baixo"]
                  ).map((value) => ({
                    value,
                    label: value === "Baixo" ? "Abaixo do mínimo (inclui zerados)" : value,
                  })),
                ]}
              />
            </>
          )}
        </div>
        {equipment ? (
          <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
            {visible.map((a) => {
              const busy = inRepair(a),
                last = a.services[0]
              return (
                <article
                  key={a.id}
                  className="flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-4 text-sm transition-shadow hover:shadow-sm"
                >
                  <div className="flex flex-wrap justify-between gap-1">
                    <Badge variant={busy ? "warning" : "success"}>
                      {busy && <WrenchIcon />}
                      {busy ? "Em manutenção" : "Disponível"}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{a.code}</span>
                  </div>
                  <AssetIdentity asset={a} />
                  <p className="line-clamp-2 text-xs wrap-anywhere text-muted-foreground">
                    {last?.notes || "Sem pendências registradas"}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center justify-between border-t pt-2 text-xs text-muted-foreground">
                    {last ? date(last.finished ?? last.started) : "Sem manutenções"}
                    <Button size="sm" variant="link" onClick={() => show(a)}>
                      <EyeIcon />
                      Ver ficha
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border bg-card">
            {history ? (
              <MovementTable movements={historyData.data?.items ?? []} items={all} />
            ) : (
              <div className="overflow-x-auto">
                <table className="block w-full text-left text-sm @2xl:table">
                  <thead className="hidden bg-muted/40 text-xs text-muted-foreground @2xl:table-header-group">
                    <tr>
                      {["Insumo", "Unidade", "Saldo atual", "Mínimo", "Localização", "Situação", "Ações"].map((v) => (
                        <th className="px-3 py-3 font-medium" key={v}>
                          {v}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="block divide-y @2xl:table-row-group">
                    {rows.slice((page - 1) * 25, page * 25).map((i) => (
                      <tr
                        key={i.id}
                        className="grid grid-cols-2 items-center gap-2 p-4 wrap-anywhere hover:bg-muted/40 @2xl:table-row [&>td]:@2xl:px-3 [&>td]:@2xl:py-3"
                      >
                        <td className="col-span-2">
                          <button
                            className="cursor-pointer text-left font-semibold hover:underline"
                            onClick={() => show(i)}
                          >
                            {i.name}
                          </button>
                          <p className="text-xs text-muted-foreground">#{i.protocol_number}</p>
                        </td>
                        <td>
                          <span className="text-xs text-muted-foreground @2xl:hidden">Unidade · </span>
                          {i.labStock.unit}
                        </td>
                        <td>
                          <span className="text-xs text-muted-foreground @2xl:hidden">Saldo · </span>
                          {balance(i)}
                        </td>
                        <td>
                          <span className="text-xs text-muted-foreground @2xl:hidden">Mínimo · </span>
                          {i.labStock.minimum}
                        </td>
                        <td>
                          <span className="text-xs text-muted-foreground @2xl:hidden">Local · </span>
                          {i.labStock.shelf}
                        </td>
                        <td>
                          <Badge variant={!balance(i) ? "destructive" : low(i) ? "warning" : "success"}>
                            {status(i)}
                          </Badge>
                        </td>
                        <td>
                          <div className="flex">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={"Movimentar " + i.name}
                              onClick={() => show(i)}
                            >
                              <ArrowLeftRightIcon />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={"Histórico de " + i.name}
                              onClick={() => {
                                switchTab("Movimentações")
                                setItem(i.id)
                              }}
                            >
                              <HistoryIcon />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <ListPagination
              label={tab}
              pagination={{ page, pageSize: 25, total, totalPages: Math.max(1, Math.ceil(total / 25)) }}
              onPageChange={setPage}
            />
          </div>
        )}
        {(equipment ? assets : history ? historyData : supplies).isSuccess && !(equipment ? visible.length : total) && (
          <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
            Nenhum registro encontrado.
          </p>
        )}
      </section>
      <Dialog
        open={!!modal}
        onOpenChange={(v) => {
          if (!v) show(null)
        }}
      >
        <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {modal === "new"
                ? "Novo equipamento"
                : modal === "supply"
                  ? "Novo insumo"
                  : modal && typeof modal === "object" && "services" in modal
                    ? "Ficha do equipamento"
                    : "Insumos e movimentações"}
            </DialogTitle>
            <DialogDescription>
              {modal === "supply"
                ? "O saldo inicial é zero. Registre o lote e a validade na primeira entrada no laboratório."
                : modal === "new"
                  ? "Identifique o equipamento e o setor que o utiliza no laboratório."
                  : "Almoxarifado do laboratório"}
            </DialogDescription>
          </DialogHeader>
          {modal === "new" ? (
            <EquipmentForm
              saved={() => {
                switchTab("Equipamentos")
                show(null)
              }}
              machines={machines}
              close={() => show(null)}
            />
          ) : modal === "supply" ? (
            <SupplyForm
              saved={() => {
                switchTab("Insumos")
                show(null)
              }}
              items={all}
              inspect={show}
              done={() => show(null)}
            />
          ) : modal === "move" ? (
            <LabSelect
              label="Selecione o insumo"
              placeholder="Selecione o insumo"
              value=""
              change={(v) => show(all.find((i) => i.id === v) ?? null)}
              items={all.map((i) => ({ value: i.id, label: i.name }))}
            />
          ) : (
            modal &&
            ("services" in modal ? (
              <AssetCard asset={machines.find((a) => a.id === modal.id) ?? modal} technical={technical} items={all} />
            ) : (
              <SupplyCard items={all} manager={manager} item={all.find((i) => i.id === modal.id) ?? modal} />
            ))
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
function inRepair(a: Equipment) {
  return !!a.services[0] && !a.services[0].finished
}
function AssetIdentity({ asset }: { asset: Equipment }) {
  const Icon = /refriger|freezer|geladeira/i.test(asset.name)
    ? RefrigeratorIcon
    : /microsc/i.test(asset.name)
      ? MicroscopeIcon
      : /centríf|centrif|analis/i.test(asset.name)
        ? FlaskConicalIcon
        : ScanLineIcon
  return (
    <div className="flex items-center gap-3">
      <div className="grid size-20 shrink-0 place-items-center rounded-xl bg-linear-to-br from-primary/5 to-primary/15 text-primary">
        <Icon className="size-12" strokeWidth={1.4} />
      </div>
      <div className="min-w-0 wrap-anywhere">
        <h3 className="font-semibold">{asset.name}</h3>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPinIcon className="size-3" />
          {asset.sector} · {asset.code}
        </p>
      </div>
    </div>
  )
}
