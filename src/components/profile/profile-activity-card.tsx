import { useState } from "react"
import { HistoryIcon, RefreshCwIcon } from "lucide-react"

import { ACTIVITY_ALL, ActivityActionSelect } from "@/components/audit/activity-action-select"
import { ActivityLogList } from "@/components/audit/activity-log-list"
import { BrandLoader } from "@/components/brand-loader"
import { ListPagination } from "@/components/list-pagination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { useProfileActivity } from "@/hooks/use-profile"

const PAGE_SIZE = 20

/** "Minha atividade": só as ações do próprio usuário (`GET /profile/activity`), com filtro por ação e paginação. */
export function ProfileActivityCard() {
  const [page, setPage] = useState(1)
  const [action, setAction] = useState(ACTIVITY_ALL)

  const { data, isPending, isFetching, refetch, error } = useProfileActivity({
    page,
    pageSize: PAGE_SIZE,
    action: action === ACTIVITY_ALL ? undefined : action,
  })
  const logs = data?.data
  const filtered = action !== ACTIVITY_ALL

  const changeAction = (next: string | null) => {
    setAction(next ?? ACTIVITY_ALL)
    setPage(1)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Minha atividade</CardTitle>
        <CardDescription>
          {data === undefined
            ? "Mais recentes primeiro"
            : `${data.pagination.total.toLocaleString("pt-BR")} ${data.pagination.total === 1 ? "registro" : "registros"} · mais recentes primeiro`}
        </CardDescription>
        <CardAction>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Atualizar"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCwIcon />
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <ActivityActionSelect personal value={action} onValueChange={changeAction} />
          {filtered ? (
            <Button variant="ghost" size="sm" onClick={() => changeAction(ACTIVITY_ALL)}>
              Limpar filtro
            </Button>
          ) : null}
        </div>

        {error !== null && logs === undefined ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível carregar sua atividade</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        ) : isPending || logs === undefined ? (
          <BrandLoader label="Carregando sua atividade…" />
        ) : logs.length === 0 ? (
          <Empty className="border border-dashed p-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HistoryIcon />
              </EmptyMedia>
              <EmptyTitle>Nenhum registro</EmptyTitle>
              <EmptyDescription>
                {filtered ? "Nada corresponde ao filtro escolhido." : "Você ainda não tem atividade registrada."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ActivityLogList logs={logs} />
        )}
      </CardContent>

      {data === undefined || data.pagination.total === 0 ? null : (
        <CardFooter>
          <ListPagination pagination={data.pagination} label="registros de atividade" onPageChange={setPage} />
        </CardFooter>
      )}
    </Card>
  )
}
