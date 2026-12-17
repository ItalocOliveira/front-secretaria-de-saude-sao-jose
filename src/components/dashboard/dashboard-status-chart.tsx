import { Pie, PieChart, Sector, type PieSectorShapeProps } from "recharts"

import type { ApacStatus } from "@/lib/apac"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"

export type StatusSlice = { status: ApacStatus; label: string; count: number; fill: string }

/** Quanto a fatia sob o mouse se afasta do centro, em px. */
const HOVER_OFFSET = 6

/** Fatia que se desprende sutilmente da rosca com o hover (`isActive` vem do tooltip do Recharts). */
function StatusSector(props: PieSectorShapeProps) {
  // `index` é do Recharts e não é um atributo SVG: sai do spread.
  const { isActive, index, ...sector } = props
  void index

  const angle = (-(sector.midAngle ?? 0) * Math.PI) / 180
  const dx = isActive ? Math.cos(angle) * HOVER_OFFSET : 0
  const dy = isActive ? Math.sin(angle) * HOVER_OFFSET : 0

  return (
    <Sector
      {...sector}
      className="transition-[translate] duration-150 ease-out motion-reduce:transition-none"
      style={{ translate: `${dx}px ${dy}px` }}
    />
  )
}

/** Pizza em rosca com o total no centro. Só na tela, carregada via `React.lazy`. */
export function DashboardStatusChart({ slices, total }: { slices: StatusSlice[]; total: number }) {
  const config = Object.fromEntries(
    slices.map((slice) => [slice.status, { label: slice.label, color: slice.fill }])
  ) satisfies ChartConfig

  return (
    <ChartContainer
      config={config}
      className="relative aspect-square h-52 w-52 shrink-0 [&_.recharts-surface]:overflow-visible"
    >
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent nameKey="status" hideLabel />} />
        <Pie
          data={slices}
          dataKey="count"
          nameKey="status"
          innerRadius="62%"
          outerRadius="92%"
          stroke="var(--card)"
          strokeWidth={2}
          isAnimationActive={false}
          shape={StatusSector}
        />
        <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle">
          <tspan x="50%" dy="-0.3em" className="fill-foreground text-2xl font-bold tabular-nums">
            {total.toLocaleString("pt-BR")}
          </tspan>
          <tspan x="50%" dy="1.6em" className="fill-muted-foreground text-xs">
            APACs
          </tspan>
        </text>
      </PieChart>
    </ChartContainer>
  )
}
