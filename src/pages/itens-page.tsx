import { useState } from "react"
import { useLocation } from "react-router"

import { ALL } from "@/lib/apac-filters"
import {
  defaultItemPeriodRange,
  EMPTY_ITENS_FILTERS,
  readItensLocationState,
  resolveItemPeriod,
  type ItensFiltersValue,
} from "@/lib/itens"
import { canAccessReports } from "@/lib/permissions"
import { buildReportRequest } from "@/lib/report"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useItens } from "@/hooks/use-itens"
import { useSession } from "@/hooks/use-session"
import { useApacsReport } from "@/hooks/use-reports"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { BrandLoader } from "@/components/brand-loader"
import { AppHeader } from "@/components/layout/app-header"
import { ItemCreateDialog } from "@/components/itens/item-create-dialog"
import { ItensHistoryCard } from "@/components/itens/itens-history-card"
import { ItensFilters } from "@/components/itens/itens-filters"
import { ItensStats } from "@/components/itens/itens-stats"
import { ItensTableCard } from "@/components/itens/itens-table-card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const NO_ITENS: never[] = []
/** Linhas compactas: cabem mais produtos por página do que antes (10, com foto). */
const PAGE_SIZE = 20

export function ItensPage() {
  const location = useLocation()
  const { claims } = useSession()
  // `MEDICO`/`ENFERMEIRO`/`DENTISTA` acessam o almoxarifado, mas não o relatório (`403`): sem indicadores.
  const showStats = claims !== null && canAccessReports(claims.role)
  const [locationKey, setLocationKey] = useState(location.key)
  const [initial, setInitial] = useState(() => readItensLocationState(location.state))
  const [filters, setFilters] = useState<ItensFiltersValue>({ ...EMPTY_ITENS_FILTERS, search: initial.search })
  const [page, setPage] = useState(1)
  const [tab, setTab] = useState("produtos")

  // Nova navegação para cá (ex.: clique no sino já estando no almoxarifado): recomeça com o
  // estado que veio nela. Ajuste durante o render, sem `useEffect`.
  if (location.key !== locationKey) {
    const next = readItensLocationState(location.state)
    setLocationKey(location.key)
    setInitial(next)
    setFilters({ ...EMPTY_ITENS_FILTERS, search: next.search })
    setPage(1)
    setTab("produtos")
  }

  // Cada tecla viraria um `GET /itens`: a busca só vai para a API depois de uma pausa.
  const debouncedSearch = useDebouncedValue(filters.search)
  const { data, isPending, isFetching, refetch, error } = useItens({
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch,
    status: filters.status === ALL ? undefined : filters.status,
  })
  // Indicadores: `inventory` do relatório (base inteira, não a página). Mesmo período das colunas.
  // Sem período escolhido: últimos 7 dias — o relatório precisa das datas explícitas (o padrão dele é o mês).
  const range = filters.period ?? defaultItemPeriodRange()
  const report = useApacsReport(buildReportRequest(range, "day"), { enabled: showStats })
  const period = resolveItemPeriod(range)

  const changeFilters = (next: ItensFiltersValue) => {
    // Período só muda colunas e indicadores — não precisa voltar para a página 1.
    if (next.search !== filters.search || next.status !== filters.status) {
      setPage(1)
    }
    setFilters(next)
  }

  return (
    <>
      <AppHeader section="Almoxarifado" />

      <div className="flex flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">Almoxarifado</h1>
            <p className="text-muted-foreground">Controle de estoque dos setores da saúde.</p>
          </div>
          <ItemCreateDialog />
        </div>
        <ProntuarioSandboxNotice />

        {/* Primeira carga: marca ICOS no lugar do conteúdo (refetches seguem nos skeletons). */}
        {isPending && error === null ? (
          <BrandLoader label="Carregando almoxarifado…" />
        ) : (
          <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
            <TabsList>
              <TabsTrigger value="produtos">Produtos</TabsTrigger>
              <TabsTrigger value="historico">Histórico</TabsTrigger>
            </TabsList>
            <TabsContent value="produtos" className="flex flex-col gap-6 pt-2">
              {showStats ? <ItensStats inventory={report.data?.inventory} isPending={report.isPending} /> : null}

              <ItensTableCard
                // Remonta a cada navegação: o detalhe pedido pelo sino abre assim que o item chegar.
                key={locationKey}
                defaultSelectedId={initial.itemId}
                itens={data?.data ?? NO_ITENS}
                pagination={data?.pagination}
                onPageChange={setPage}
                isPending={isPending}
                isFetching={isFetching}
                onRefresh={() => {
                  void refetch()
                  if (showStats) {
                    void report.refetch()
                  }
                }}
                error={error}
                isSearching={debouncedSearch.trim() !== "" || filters.status !== ALL}
                period={period}
                toolbar={<ItensFilters value={filters} onValueChange={changeFilters} />}
              />
            </TabsContent>
            <TabsContent value="historico" className="pt-2">
              <ItensHistoryCard />
            </TabsContent>
          </Tabs>
        )}
      </div>
    </>
  )
}
