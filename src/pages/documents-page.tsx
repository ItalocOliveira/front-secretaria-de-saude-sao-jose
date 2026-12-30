import { useState } from "react"
import { format } from "date-fns"

import { ALL } from "@/lib/apac-filters"
import { EMPTY_DOCUMENTS_FILTERS, isDocumentsFiltersDirty, type DocumentsFiltersValue } from "@/lib/document"
import { canManageDocuments } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useDocuments, useDocumentsSummary } from "@/hooks/use-documents"
import { useSession } from "@/hooks/use-session"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { BrandLoader } from "@/components/brand-loader"
import { AppHeader } from "@/components/layout/app-header"
import { DocumentFormCard } from "@/components/documents/document-form-card"
import { DocumentsFilters } from "@/components/documents/documents-filters"
import { DocumentsStats } from "@/components/documents/documents-stats"
import { DocumentsTableCard } from "@/components/documents/documents-table-card"

const NO_DOCUMENTS: never[] = []
const PAGE_SIZE = 10

const toApiDate = (date: Date | undefined) => (date === undefined ? undefined : format(date, "yyyy-MM-dd"))

export function DocumentsPage() {
  const { claims } = useSession()
  // `RECEPCIONISTA` só tem `POST /documents`: vê o formulário, mas não a lista nem os indicadores (GET daria 403).
  const canManage = claims !== null && canManageDocuments(claims.role)
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState<DocumentsFiltersValue>(EMPTY_DOCUMENTS_FILTERS)
  const search = useDebouncedValue(filters.search)

  const { data, isPending, isFetching, refetch, error } = useDocuments(
    {
      page,
      pageSize: PAGE_SIZE,
      search,
      type: filters.type === ALL ? undefined : filters.type,
      destination: filters.destination === ALL ? undefined : filters.destination,
      status: filters.status === ALL ? undefined : filters.status,
      startDate: toApiDate(filters.period?.from),
      endDate: toApiDate(filters.period?.to),
    },
    { enabled: canManage }
  )
  const summary = useDocumentsSummary({ enabled: canManage })

  // Qualquer filtro novo volta para a página 1.
  const changeFilters = (next: DocumentsFiltersValue) => {
    setFilters(next)
    setPage(1)
  }

  return (
    <>
      <AppHeader section="Documentos" />

      <div className="flex flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">
            Documentos e protocolos
          </h1>
          <p className="text-muted-foreground">
            {canManage
              ? "Cadastro, encaminhamento e acompanhamento de documentos administrativos."
              : "Cadastre um documento para gerar o protocolo e encaminhar a outro setor."}
          </p>
        </div>
        <ProntuarioSandboxNotice />

        {/* Primeira carga: marca ICOS no lugar do conteúdo (refetches seguem nos skeletons). */}
        {canManage && isPending && error === null ? (
          <BrandLoader label="Carregando documentos…" />
        ) : (
          <>
            {canManage ? <DocumentsStats summary={summary.data} isPending={summary.isPending} /> : null}

            <div
              className={cn(
                "grid items-start gap-6 *:min-w-0",
                canManage ? "xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]" : "max-w-2xl"
              )}
            >
              <DocumentFormCard />
              {canManage ? (
                <DocumentsTableCard
                  documents={data?.data ?? NO_DOCUMENTS}
                  pagination={data?.pagination}
                  onPageChange={setPage}
                  isPending={isPending}
                  isFetching={isFetching}
                  onRefresh={() => {
                    void refetch()
                    void summary.refetch()
                  }}
                  error={error}
                  isFiltering={isDocumentsFiltersDirty(filters)}
                  toolbar={<DocumentsFilters value={filters} onValueChange={changeFilters} />}
                />
              ) : null}
            </div>
          </>
        )}
      </div>
    </>
  )
}
