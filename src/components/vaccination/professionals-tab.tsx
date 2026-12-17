import { useState } from "react"
import { CheckIcon, InboxIcon, PencilIcon, PlusIcon, RefreshCwIcon, SearchIcon, XIcon } from "lucide-react"

import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import type { VaccinationProfessional } from "@/api/vaccination"
import { MAX_PROFESSIONAL_NAME_LENGTH } from "@/lib/vaccination"
import { cn } from "@/lib/utils"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useCreateProfessional, useProfessionals, useUpdateProfessional } from "@/hooks/use-vaccination"
import { ListPagination } from "@/components/list-pagination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { toast } from "@/components/ui/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const PAGE_SIZE = 10
const NO_PROFESSIONALS: VaccinationProfessional[] = []

/** Cadastro simples (só o nome). `professional === null` = novo. Nome repetido no município → `409`. */
function ProfessionalDialog({
  open,
  professional,
  onOpenChange,
}: {
  open: boolean
  professional: VaccinationProfessional | null
  onOpenChange: (open: boolean) => void
}) {
  const [name, setName] = useState<string | null>(null)
  const create = useCreateProfessional()
  const update = useUpdateProfessional()
  const saving = create.isPending || update.isPending
  const error = create.error ?? update.error
  const current = name ?? professional?.name ?? ""

  const close = () => {
    create.reset()
    update.reset()
    setName(null)
    onOpenChange(false)
  }

  const submit = () => {
    const trimmed = current.trim()
    if (trimmed === "") return
    const onSuccess = () => {
      toast.add({
        title: professional === null ? "Profissional cadastrado" : "Profissional atualizado",
        description: trimmed,
      })
      close()
    }
    if (professional === null) {
      create.mutate(trimmed, { onSuccess })
    } else if (trimmed === professional.name) {
      close()
    } else {
      update.mutate({ id: professional.id, payload: { name: trimmed } }, { onSuccess })
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{professional === null ? "Novo profissional" : "Editar profissional"}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {error === null ? null : (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível salvar</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          )}
          <Field>
            <FieldLabel htmlFor="profissional-nome">Nome completo do profissional</FieldLabel>
            <Input
              id="profissional-nome"
              maxLength={MAX_PROFESSIONAL_NAME_LENGTH}
              autoFocus
              value={current}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") submit()
              }}
            />
            <FieldDescription>
              Cadastro independente (não é usuário do sistema). Depois de salvo, fica disponível ao registrar uma
              aplicação.
            </FieldDescription>
          </Field>
        </div>

        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close} disabled={saving}>
                Cancelar
              </Button>
            }
          />
          <Button onClick={submit} disabled={saving || current.trim() === ""}>
            {saving ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Aba "Profissionais": lista, busca por nome, cadastro, edição e ativar/desativar. Não existe
 * exclusão: quem saiu da equipe fica inativo (some do seletor, continua no histórico).
 */
export function ProfessionalsTab() {
  const [searchText, setSearchText] = useState("")
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<{ professional: VaccinationProfessional | null } | null>(null)
  const search = useDebouncedValue(searchText)
  const update = useUpdateProfessional()

  const { data, isPending, isFetching, error, refetch } = useProfessionals({ page, pageSize: PAGE_SIZE, search })
  const professionals = data?.data ?? NO_PROFESSIONALS
  const pagination = data?.pagination

  const toggleActive = (professional: VaccinationProfessional) =>
    update.mutate(
      { id: professional.id, payload: { active: !professional.active } },
      {
        onSuccess: () =>
          toast.add({
            title: professional.active ? "Profissional desativado" : "Profissional reativado",
            description: professional.name,
          }),
      }
    )

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-3.5">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          Profissionais
          {pagination === undefined ? null : (
            <Badge variant="outline" className="tabular-nums">
              {pagination.total}
            </Badge>
          )}
        </CardTitle>
        <CardAction className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Atualizar lista"
                  disabled={isFetching}
                  onClick={() => void refetch()}
                >
                  <RefreshCwIcon className={cn(isFetching && "animate-spin")} />
                </Button>
              }
            />
            <TooltipContent>Atualizar</TooltipContent>
          </Tooltip>
          <Button size="sm" onClick={() => setDialog({ professional: null })}>
            <PlusIcon data-icon="inline-start" />
            Novo profissional
          </Button>
        </CardAction>
      </CardHeader>

      <div className="border-b px-4 pb-4">
        <InputGroup className="max-w-md">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Buscar profissional pelo nome"
            placeholder="Buscar pelo nome"
            maxLength={MAX_SEARCH_LENGTH}
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value)
              setPage(1)
            }}
          />
          {searchText ? (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="Limpar busca"
                onClick={() => {
                  setSearchText("")
                  setPage(1)
                }}
              >
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          ) : null}
        </InputGroup>
      </div>

      <CardContent className="px-0">
        {error === null ? null : (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>Não foi possível carregar os profissionais</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          </div>
        )}

        {update.error === null ? null : (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>Não foi possível alterar o profissional</AlertTitle>
              <AlertDescription>{update.error.message}</AlertDescription>
            </Alert>
          </div>
        )}

        {isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : null}

        {!isPending && error === null && professionals.length === 0 ? (
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <InboxIcon />
              </EmptyMedia>
              <EmptyTitle>Nenhum profissional encontrado</EmptyTitle>
              <EmptyDescription>
                {search === ""
                  ? "Cadastre quem aplica as vacinas para poder registrar as aplicações."
                  : "Nenhum profissional corresponde à busca."}
              </EmptyDescription>
            </EmptyHeader>
            {search === "" ? (
              <EmptyContent>
                <Button onClick={() => setDialog({ professional: null })}>
                  <PlusIcon data-icon="inline-start" />
                  Novo profissional
                </Button>
              </EmptyContent>
            ) : null}
          </Empty>
        ) : null}

        {professionals.length > 0 ? (
          <div className="overflow-x-auto">
            <Table className="min-w-125">
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="pl-5">Nome</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="pr-5 text-right">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {professionals.map((professional) => (
                  <TableRow key={professional.id}>
                    <TableCell className="py-3 pl-5 font-semibold">{professional.name}</TableCell>
                    <TableCell>
                      <label className="flex w-fit items-center gap-2 text-sm">
                        <Switch
                          checked={professional.active}
                          disabled={update.isPending}
                          aria-label={`${professional.active ? "Desativar" : "Reativar"} ${professional.name}`}
                          onCheckedChange={() => toggleActive(professional)}
                        />
                        <Badge variant={professional.active ? "success" : "secondary"}>
                          {professional.active ? "Ativo" : "Inativo"}
                        </Badge>
                      </label>
                    </TableCell>
                    <TableCell className="pr-5">
                      <div className="flex justify-end">
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Editar ${professional.name}`}
                                onClick={() => setDialog({ professional })}
                              >
                                <PencilIcon />
                              </Button>
                            }
                          />
                          <TooltipContent>Editar</TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}

        {pagination !== undefined && pagination.total > 0 ? (
          <ListPagination pagination={pagination} label="profissionais" onPageChange={setPage} />
        ) : null}
      </CardContent>

      <ProfessionalDialog
        open={dialog !== null}
        professional={dialog?.professional ?? null}
        onOpenChange={(open) => (open ? null : setDialog(null))}
      />
    </Card>
  )
}
