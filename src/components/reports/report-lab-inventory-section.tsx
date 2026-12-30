import type { ReportLabInventory } from "@/api/reports"
import { destinationLabel, formatDifference, toBreakdown, unitsOf } from "@/lib/report"
import { ReportBreakdownCard } from "@/components/reports/report-breakdown-card"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const formatCount = (value: number) => value.toLocaleString("pt-BR")

/** Almoxarifado do laboratório no relatório (`labInventory`): sem tipo nem status de item, diferente do geral. */
export function ReportLabInventorySection({ inventory }: { inventory: ReportLabInventory }) {
  const { stock, movementsInPeriod: movements } = inventory
  const cards = [
    { label: "Insumos cadastrados", value: stock.totalItems, hint: `${formatCount(stock.totalUnits)} utilizáveis` },
    { label: "Estoque baixo", value: stock.lowStockCount, hint: `${formatCount(stock.expiredUnits)} vencido(s)` },
    {
      label: "Entradas no período",
      value: movements.entries.units,
      hint: `em ${formatCount(movements.entries.count)} movimentação(ões)`,
    },
    {
      label: "Saídas no período",
      value: movements.outputs.units,
      hint: `Saldo ${formatDifference(movements.balance)}`,
    },
  ]

  return (
    <section className="flex flex-col gap-4 pt-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-lg font-medium">Almoxarifado do laboratório</h2>
        <p className="text-sm text-muted-foreground">
          O estoque é a situação atual; entradas, saídas e destinos são do período.
        </p>
      </div>

      <div className="grid gap-4 *:min-w-0 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label} size="sm">
            <CardHeader>
              <CardDescription>{card.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{formatCount(card.value)}</CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-xs text-muted-foreground">{card.hint}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 *:min-w-0 lg:grid-cols-2">
        <ReportBreakdownCard
          title="Saídas por destino"
          description="Unidades retiradas no período"
          entries={toBreakdown(unitsOf(movements.outputsByDestination), destinationLabel)}
          isPending={false}
          emptyDescription="Nenhuma saída registrada no período."
        />
        <ReportBreakdownCard
          title="Insumos mais retirados"
          description="Unidades retiradas no período"
          entries={toBreakdown(
            Object.fromEntries(movements.topOutputItems.map((item) => [`${item.name} (${item.unit})`, item.units])),
            (key) => key
          )}
          isPending={false}
          emptyDescription="Nenhuma saída registrada no período."
        />
      </div>
    </section>
  )
}
