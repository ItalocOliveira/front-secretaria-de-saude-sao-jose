import { useState } from "react"
import { HistoryIcon, RefreshCwIcon, XIcon } from "lucide-react"

import type { ActivityLogUser } from "@/api/activity-logs"
import { useActivityLogs } from "@/hooks/use-activity-logs"
import type { ActivityArea } from "@/lib/activity"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { ACTIVITY_ALL, ActivityActionSelect } from "@/components/audit/activity-action-select"
import { ActivityAreaSelect } from "@/components/audit/activity-area-select"
import { ActivityLogList } from "@/components/audit/activity-log-list"
import { BrandLoader } from "@/components/brand-loader"
import { AppHeader } from "@/components/layout/app-header"
import { ListPagination } from "@/components/list-pagination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

const PAGE_SIZE = 20
const ALL = ACTIVITY_ALL

/**
 * Registro de atividade do município (`GET /activity-logs`), mais recentes primeiro — só
 * `DEV`/`SECRETARIO`/`DIRETOR` (`AUDIT_ROLES`). Filtros vão para a API: módulo (`area`), ação (`action`) e
 * pessoa (`userId`, escolhida clicando no nome de quem fez). Não filtre no array carregado: ele é só uma página.
 */
export function AuditPage() {
  const [page, setPage] = useState(1)
  const [area, setArea] = useState(ALL)
  const [action, setAction] = useState(ALL)
  const [user, setUser] = useState<ActivityLogUser | null>(null)

  const selectedArea = area === ALL ? undefined : (area as ActivityArea)

  const { data, isPending, isFetching, refetch, error } = useActivityLogs({
    page,
    pageSize: PAGE_SIZE,
    area: selectedArea?.toUpperCase() as Uppercase<ActivityArea> | undefined,
    action: action === ALL ? undefined : action,
    userId: user?.id,
  })
  const logs = data?.data

  // Filtro novo volta para a página 1 (a atual pode nem existir no resultado novo).
  const changeAction = (next: string | null) => {
    setAction(next ?? ALL)
    setPage(1)
  }
  // A ação escolhida pode ser de outro módulo, o que daria lista vazia: volta para "todas".
  const changeArea = (next: string | null) => {
    setArea(next ?? ALL)
    changeAction(ALL)
  }
  const changeUser = (next: ActivityLogUser | null) => {
    setUser(next)
    setPage(1)
  }

  const filtered = area !== ALL || action !== ALL || user !== null

  return (
    <>
      <AppHeader section="Auditoria" />

      <div className="flex flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">Auditoria</h1>
          <p className="text-muted-foreground">
            Quem fez o quê neste município, em todos os módulos ou em um de cada vez.
          </p>
        </div>
        <ProntuarioSandboxNotice />

        <Card>
          <CardHeader>
            <CardTitle>Registro de atividade</CardTitle>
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
              <ActivityAreaSelect value={area} onValueChange={changeArea} />
              <ActivityActionSelect value={action} onValueChange={changeAction} area={selectedArea} />

              {user === null ? (
                <span className="text-sm text-muted-foreground">
                  Clique no nome de alguém para ver só as ações dele.
                </span>
              ) : (
                <Badge variant="secondary" className="h-8 gap-1.5 pr-1 text-sm">
                  Só {user.name}
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Remover filtro de ${user.name}`}
                    onClick={() => changeUser(null)}
                  >
                    <XIcon />
                  </Button>
                </Badge>
              )}

              {filtered ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto"
                  onClick={() => {
                    changeArea(ALL)
                    changeUser(null)
                  }}
                >
                  Limpar filtros
                </Button>
              ) : null}
            </div>

            {error !== null && logs === undefined ? (
              <Alert variant="destructive">
                <AlertTitle>Não foi possível carregar a auditoria</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            ) : isPending || logs === undefined ? (
              <BrandLoader label="Carregando auditoria…" />
            ) : logs.length === 0 ? (
              <Empty className="border border-dashed p-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <HistoryIcon />
                  </EmptyMedia>
                  <EmptyTitle>Nenhum registro</EmptyTitle>
                  <EmptyDescription>
                    {filtered ? "Nada corresponde aos filtros escolhidos." : "Ainda não há atividade registrada."}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ActivityLogList logs={logs} onUserClick={changeUser} />
            )}
          </CardContent>

          {data === undefined || data.pagination.total === 0 ? null : (
            <CardFooter>
              <ListPagination pagination={data.pagination} label="registros de atividade" onPageChange={setPage} />
            </CardFooter>
          )}
        </Card>
      </div>
    </>
  )
}
