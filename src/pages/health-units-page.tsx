import { useState } from "react"
import { HospitalIcon, PencilIcon, PlusIcon } from "lucide-react"

import type { CatalogItemDto } from "@/api/catalog"
import { useHealthUnits } from "@/hooks/use-catalog"
import { BrandLoader } from "@/components/brand-loader"
import { HealthUnitDialog } from "@/components/health-units/health-unit-dialog"
import { AppHeader } from "@/components/layout/app-header"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

/** Cadastro de unidades de saúde do município (`HEALTH_AGENT_MANAGE_ROLES`). `GET /health-units` não é paginado. */
export function HealthUnitsPage() {
  const { data: units, isPending, error } = useHealthUnits()
  // `"new"` = cadastro; uma unidade = edição.
  const [editing, setEditing] = useState<CatalogItemDto | "new" | null>(null)

  return (
    <>
      <AppHeader section="Unidades de saúde" />

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">Unidades de saúde</h1>
            <p className="text-sm text-muted-foreground">Unidades do município, usadas pelos ACS e nas APACs.</p>
          </div>
          <Button onClick={() => setEditing("new")}>
            <PlusIcon data-icon="inline-start" />
            Nova unidade
          </Button>
        </div>
        <ProntuarioSandboxNotice />

        <Card>
          <CardHeader>
            <CardTitle>Unidades cadastradas</CardTitle>
          </CardHeader>

          <CardContent>
            {error === null ? null : (
              <Alert variant="destructive">
                <AlertTitle>Não foi possível carregar as unidades</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            )}

            {isPending ? <BrandLoader label="Carregando unidades…" /> : null}

            {units !== undefined && units.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <HospitalIcon />
                  </EmptyMedia>
                  <EmptyTitle>Nenhuma unidade cadastrada</EmptyTitle>
                  <EmptyDescription>Cadastre a primeira em "Nova unidade".</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : null}

            {units !== undefined && units.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Situação</TableHead>
                      <TableHead>
                        <span className="sr-only">Ações</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {units.map((unit) => (
                      <TableRow key={unit.id}>
                        <TableCell className="font-medium">{unit.name}</TableCell>
                        <TableCell>
                          <Badge variant={unit.active ? "secondary" : "outline"}>
                            {unit.active ? "Ativa" : "Desativada"}
                          </Badge>
                        </TableCell>
                        <TableCell className="w-0">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Editar ${unit.name}`}
                            onClick={() => setEditing(unit)}
                          >
                            <PencilIcon />
                          </Button>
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
        <HealthUnitDialog
          key={editing === "new" ? "new" : editing.id}
          unit={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
