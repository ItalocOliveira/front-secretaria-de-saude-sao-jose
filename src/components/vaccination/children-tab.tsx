import { useState } from "react"
import { format } from "date-fns"
import {
  InboxIcon,
  MessageSquareWarningIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldAlertIcon,
  XIcon,
} from "lucide-react"

import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import { ALL } from "@/lib/apac-filters"
import {
  CHILD_AGE_RANGE_LIST,
  CHILD_AGE_RANGES,
  CHILD_STATUS_BADGE,
  CHILD_STATUS_LABEL,
  CHILD_STATUS_LIST,
  DOSE_SITUATION_LABEL,
  CHILD_SITUATION_LIST,
  EMPTY_CHILDREN_FILTERS,
  formatDay,
  isChildrenFiltersDirty,
  type ChildAgeRange,
  type ChildrenFiltersValue,
  type DoseSituation,
  type VaccinationChildStatus,
} from "@/lib/vaccination"
import { cn } from "@/lib/utils"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useChildren } from "@/hooks/use-vaccination"
import { DateRangePicker } from "@/components/apacs/date-range-picker"
import { ListPagination } from "@/components/list-pagination"
import { ChildDetailsDialog } from "@/components/vaccination/child-details-dialog"
import { ChildFormDialog } from "@/components/vaccination/child-form-dialog"
import { DoseSituationBadge } from "@/components/vaccination/dose-situation-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { CopyValue } from "@/components/copy-value"
import { ChildDocument } from "@/components/vaccination/child-document"

const PAGE_SIZE = 10
const SKELETON_ROWS = 5
const NO_CHILDREN: never[] = []

const toApiDate = (date: Date | undefined) => (date === undefined ? undefined : format(date, "yyyy-MM-dd"))

/**
 * Aba "Crianças": filtros (nome da criança ou do responsável, status, situação da próxima dose e
 * período dela), tabela paginada e atalho para o cadastro. Clicar na linha abre o modal de
 * acompanhamento. Tudo filtra na API — a lista é só uma página. CPF/CNS não entram na busca.
 */
export function ChildrenTab() {
  const [filters, setFilters] = useState<ChildrenFiltersValue>(EMPTY_CHILDREN_FILTERS)
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const search = useDebouncedValue(filters.search)

  const { data, isPending, isFetching, error, refetch } = useChildren({
    page,
    pageSize: PAGE_SIZE,
    search,
    status: filters.status,
    situation: filters.situation === ALL ? undefined : filters.situation,
    nextFrom: toApiDate(filters.period?.from),
    nextTo: toApiDate(filters.period?.to),
    minAgeMonths: filters.age === ALL ? undefined : CHILD_AGE_RANGES[filters.age].minAgeMonths,
    maxAgeMonths: filters.age === ALL ? undefined : CHILD_AGE_RANGES[filters.age].maxAgeMonths,
  })

  const children = data?.data ?? NO_CHILDREN
  const pagination = data?.pagination
  const dirty = isChildrenFiltersDirty(filters)

  // Qualquer filtro novo volta para a página 1.
  const patch = (partial: Partial<ChildrenFiltersValue>) => {
    setFilters({ ...filters, ...partial })
    setPage(1)
  }

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-3.5">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          Crianças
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
          <Button size="sm" onClick={() => setCreating(true)}>
            <PlusIcon data-icon="inline-start" />
            Nova criança
          </Button>
        </CardAction>
      </CardHeader>

      <div className="flex flex-wrap items-center gap-2.5 border-b px-4 pb-4">
        <InputGroup className="min-w-0 flex-[1_1_240px]">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Buscar pelo nome da criança ou do responsável"
            placeholder="Nome da criança ou do responsável"
            maxLength={MAX_SEARCH_LENGTH}
            value={filters.search}
            onChange={(event) => patch({ search: event.target.value })}
          />
          {filters.search ? (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="Limpar busca" onClick={() => patch({ search: "" })}>
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          ) : null}
        </InputGroup>

        <div className="w-full sm:w-48">
          <Select
            value={filters.status}
            onValueChange={(status: string | null) =>
              patch({ status: (status ?? filters.status) as VaccinationChildStatus })
            }
          >
            <SelectTrigger aria-label="Filtrar por status" className="w-full">
              <SelectValue>
                {(status: string | null) => (status ? CHILD_STATUS_LABEL[status as VaccinationChildStatus] : "")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {CHILD_STATUS_LIST.map((status) => (
                  <SelectItem key={status} value={status}>
                    {CHILD_STATUS_LABEL[status]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="w-full sm:w-44">
          <Select
            value={filters.age}
            onValueChange={(age: string | null) => patch({ age: (age ?? ALL) as ChildAgeRange | typeof ALL })}
          >
            <SelectTrigger aria-label="Filtrar por idade" className="w-full">
              <SelectValue>
                {(age: string | null) =>
                  age === null || age === ALL ? "Todas as idades" : CHILD_AGE_RANGES[age as ChildAgeRange].label
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL}>Todas as idades</SelectItem>
                {CHILD_AGE_RANGE_LIST.map((age) => (
                  <SelectItem key={age} value={age}>
                    {CHILD_AGE_RANGES[age].label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="w-full sm:w-56">
          <Select
            value={filters.situation}
            onValueChange={(situation: string | null) =>
              patch({ situation: (situation ?? ALL) as DoseSituation | typeof ALL })
            }
          >
            <SelectTrigger aria-label="Filtrar pela situação da próxima dose" className="w-full">
              <SelectValue>
                {(situation: string | null) =>
                  situation === null || situation === ALL
                    ? "Próxima dose: todas"
                    : DOSE_SITUATION_LABEL[situation as DoseSituation]
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL}>Próxima dose: todas</SelectItem>
                {CHILD_SITUATION_LIST.map((situation) => (
                  <SelectItem key={situation} value={situation}>
                    {DOSE_SITUATION_LABEL[situation]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="w-full sm:w-64">
          <DateRangePicker
            value={filters.period}
            onValueChange={(period) => patch({ period })}
            placeholder="Data da próxima dose"
          />
        </div>

        {dirty ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFilters(EMPTY_CHILDREN_FILTERS)
              setPage(1)
            }}
          >
            <XIcon data-icon="inline-start" />
            Limpar
          </Button>
        ) : null}
      </div>

      <CardContent className="px-0">
        {error !== null ? (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>Não foi possível carregar as crianças</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          </div>
        ) : null}

        {isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : null}

        {!isPending && error === null && children.length === 0 ? (
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <InboxIcon />
              </EmptyMedia>
              <EmptyTitle>Nenhuma criança encontrada</EmptyTitle>
              <EmptyDescription>
                {dirty
                  ? "Nenhuma criança corresponde aos filtros. Ajuste a busca ou limpe os filtros."
                  : "Cadastre a primeira criança para começar o acompanhamento vacinal."}
              </EmptyDescription>
            </EmptyHeader>
            {dirty ? null : (
              <EmptyContent>
                <Button onClick={() => setCreating(true)}>
                  <PlusIcon data-icon="inline-start" />
                  Nova criança
                </Button>
              </EmptyContent>
            )}
          </Empty>
        ) : null}

        {children.length > 0 ? (
          <div className="overflow-x-auto">
            <Table className="min-w-190">
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="pl-5">Criança</TableHead>
                  <TableHead>Responsável</TableHead>
                  <TableHead>Próxima dose</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="pr-5">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {children.map((child) => (
                  <TableRow key={child.id} className="cursor-pointer" onClick={() => setOpenId(child.id)}>
                    <TableCell className="py-3 pl-5">
                      <div className="flex flex-col">
                        <Button
                          variant="link"
                          className="h-auto justify-start p-0 text-left font-semibold"
                          onClick={(event) => {
                            event.stopPropagation()
                            setOpenId(child.id)
                          }}
                        >
                          {child.name}
                        </Button>
                        <span className="flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground tabular-nums">
                          {child.ageLabel} · nasc. {formatDay(child.birthDate)}
                        </span>
                        {child.cpf === undefined && child.cns === undefined ? null : (
                          <span className="text-[0.8125rem] text-muted-foreground">
                            <ChildDocument cpf={child.cpf} cns={child.cns} />
                          </span>
                        )}
                        {child.hasAllergy ? (
                          <span className="flex items-center gap-1 text-[0.8125rem] font-medium text-destructive">
                            <ShieldAlertIcon className="size-3.5 shrink-0" aria-hidden />
                            <span className="truncate" title={child.allergyDescription ?? undefined}>
                              Alergia{child.allergyDescription === null ? "" : `: ${child.allergyDescription}`}
                            </span>
                          </span>
                        ) : null}
                        {child.conclusionPending ? (
                          <span className="flex items-center gap-1 text-[0.8125rem] font-medium text-success">
                            <MessageSquareWarningIcon className="size-3.5 shrink-0" aria-hidden />
                            Conclusão aguardando confirmação
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span>{child.guardianName}</span>
                        <span className="text-[0.8125rem] text-muted-foreground">
                          <CopyValue kind="Telefone" value={child.guardianPhone} />
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {child.nextDose === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <div className="flex flex-col">
                          <span>{child.nextDose.vaccine}</span>
                          <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
                            {child.nextDose.scheduledDate === null
                              ? "Sem data"
                              : formatDay(child.nextDose.scheduledDate)}
                          </span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {child.nextDose === null ? null : <DoseSituationBadge situation={child.nextDose.situation} />}
                    </TableCell>
                    <TableCell className="pr-5">
                      <Badge variant={CHILD_STATUS_BADGE[child.status]}>{CHILD_STATUS_LABEL[child.status]}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}

        {pagination !== undefined && pagination.total > 0 ? (
          <ListPagination pagination={pagination} label="crianças" onPageChange={setPage} />
        ) : null}
      </CardContent>

      <ChildDetailsDialog childId={openId} onOpenChange={(open) => (open ? null : setOpenId(null))} />
      <ChildFormDialog
        open={creating}
        child={null}
        onOpenChange={setCreating}
        // Recém-cadastrada: abre direto o acompanhamento, com as doses geradas.
        onSaved={(child) => setOpenId(child.id)}
      />
    </Card>
  )
}
