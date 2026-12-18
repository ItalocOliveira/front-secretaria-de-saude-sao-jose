import { useState } from "react"
import { Link } from "react-router"
import { ArrowLeftIcon, PlusIcon } from "lucide-react"

import { MAX_NAME_LENGTH } from "@/lib/field-limits"
import { useCreateLabCatalogExam, useLabCatalog, useToggleLabCatalogExam } from "@/hooks/use-laboratory"
import { MutationError } from "@/components/laboratory/mutation-error"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { toast } from "@/components/ui/toast"

/**
 * Catálogo de exames do município: os exames globais só ligam e desligam (o que o município pode pedir); exames
 * próprios podem ser cadastrados. Desligar não mexe em fichas que já têm o exame.
 */
export function CatalogTab() {
  const { data, isPending, error } = useLabCatalog()
  const toggle = useToggleLabCatalogExam()
  const create = useCreateLabCatalogExam()
  const [name, setName] = useState("")
  const [category, setCategory] = useState("")

  const exams = [...(data ?? [])].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))

  return (
    <div className="flex flex-col gap-4">
      <Button className="self-start" variant="outline" nativeButton={false} render={<Link to="/laboratorio/fichas" />}>
        <ArrowLeftIcon data-icon="inline-start" />
        Voltar às fichas
      </Button>
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Novo exame do município</CardTitle>
          <CardDescription>Exames cadastrados aqui valem só para este município.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <MutationError error={create.error} title="Não foi possível cadastrar o exame" />
          <FieldGroup className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field>
              <FieldLabel htmlFor="lab-exame-nome">Nome</FieldLabel>
              <Input
                id="lab-exame-nome"
                maxLength={MAX_NAME_LENGTH}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="lab-exame-categoria">Categoria</FieldLabel>
              <Input
                id="lab-exame-categoria"
                maxLength={MAX_NAME_LENGTH}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              />
            </Field>
            <Button
              disabled={create.isPending || name.trim() === "" || category.trim() === ""}
              onClick={() =>
                create.mutate(
                  { name: name.trim(), category: category.trim() },
                  {
                    onSuccess: () => {
                      toast.add({ title: "Exame cadastrado" })
                      setName("")
                      setCategory("")
                    },
                  }
                )
              }
            >
              {create.isPending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
              Cadastrar
            </Button>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card className="gap-0 pb-0">
        <CardHeader className="pb-3.5">
          <CardTitle className="text-base font-semibold">Catálogo de exames</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {error === null ? null : (
            <div className="p-4">
              <Alert variant="destructive">
                <AlertTitle>Não foi possível carregar o catálogo</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            </div>
          )}
          {isPending ? <Skeleton className="m-4 h-40" /> : null}
          {exams.length > 0 ? (
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="pl-5">Exame</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead className="pr-5 text-right">Disponível</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exams.map((exam) => (
                  <TableRow key={exam.id}>
                    <TableCell className="pl-5 font-medium">{exam.name}</TableCell>
                    <TableCell>{exam.category}</TableCell>
                    <TableCell>
                      <Badge variant={exam.global ? "outline" : "info"}>
                        {exam.global ? "Catálogo comum" : "Do município"}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <Switch
                        aria-label={`${exam.enabled ? "Desligar" : "Ligar"} ${exam.name}`}
                        checked={exam.enabled}
                        disabled={toggle.isPending}
                        onCheckedChange={(enabled) => toggle.mutate({ id: exam.id, enabled })}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
