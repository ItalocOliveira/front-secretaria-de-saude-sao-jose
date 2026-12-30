import { useState } from "react"
import { ContactRoundIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"

import type { HealthAgentDto } from "@/api/catalog"
import { useHealthAgents, useUnitLabel } from "@/hooks/use-catalog"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { BrandLoader } from "@/components/brand-loader"
import { HealthAgentDeleteAlert } from "@/components/health-agents/health-agent-delete-alert"
import { HealthAgentDialog } from "@/components/health-agents/health-agent-dialog"
import { AppHeader } from "@/components/layout/app-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

/** Cadastro de ACS do município (`HEALTH_AGENT_MANAGE_ROLES`). `GET /health-agents` não é paginado. */
export function HealthAgentsPage() {
  const { data: agents, isPending, error } = useHealthAgents()
  const unitLabel = useUnitLabel()
  // `"new"` = cadastro; um ACS = edição.
  const [editing, setEditing] = useState<HealthAgentDto | "new" | null>(null)
  const [deleting, setDeleting] = useState<HealthAgentDto | null>(null)

  return (
    <>
      <AppHeader section="ACS" />

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">Agentes de saúde</h1>
            <p className="text-sm text-muted-foreground">ACS do município e a unidade de cada um.</p>
          </div>
          <Button onClick={() => setEditing("new")}>
            <PlusIcon data-icon="inline-start" />
            Novo ACS
          </Button>
        </div>
        <ProntuarioSandboxNotice />

        <Card>
          <CardHeader>
            <CardTitle>ACS cadastrados</CardTitle>
          </CardHeader>

          <CardContent>
            {error === null ? null : (
              <Alert variant="destructive">
                <AlertTitle>Não foi possível carregar os ACS</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            )}

            {isPending ? <BrandLoader label="Carregando ACS…" /> : null}

            {agents !== undefined && agents.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ContactRoundIcon />
                  </EmptyMedia>
                  <EmptyTitle>Nenhum ACS cadastrado</EmptyTitle>
                  <EmptyDescription>Cadastre o primeiro em "Novo ACS".</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : null}

            {agents !== undefined && agents.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Unidade</TableHead>
                      <TableHead>Situação</TableHead>
                      <TableHead>
                        <span className="sr-only">Ações</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {agents.map((agent) => (
                      <TableRow key={agent.id}>
                        <TableCell className="font-medium">{agent.name}</TableCell>
                        <TableCell>{agent.unit ? unitLabel(agent.unit) : "—"}</TableCell>
                        <TableCell>
                          <Badge variant={agent.active ? "secondary" : "outline"}>
                            {agent.active ? "Ativo" : "Desativado"}
                          </Badge>
                        </TableCell>
                        <TableCell className="w-0">
                          <div className="flex justify-end">
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Editar ${agent.name}`}
                                    onClick={() => setEditing(agent)}
                                  >
                                    <PencilIcon />
                                  </Button>
                                }
                              />
                              <TooltipContent>Editar</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Excluir ${agent.name}`}
                                    onClick={() => setDeleting(agent)}
                                  >
                                    <Trash2Icon />
                                  </Button>
                                }
                              />
                              <TooltipContent>Excluir</TooltipContent>
                            </Tooltip>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {editing === null ? null : (
        <HealthAgentDialog
          key={editing === "new" ? "new" : editing.id}
          agent={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting === null ? null : <HealthAgentDeleteAlert agent={deleting} onClose={() => setDeleting(null)} />}
    </>
  )
}
