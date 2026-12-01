import { useState, type ReactNode } from "react"
import { FileSearchIcon, FileTextIcon, PencilIcon, RefreshCwIcon, Trash2Icon } from "lucide-react"

import type { Document } from "@/api/documents"
import type { PaginationInfo } from "@/api/pagination"
import { DOCUMENT_DESTINATION_LABEL, DOCUMENT_STATUS_BADGE, DOCUMENT_STATUS_LABEL, documentTitle } from "@/lib/document"
import { canDeleteDocuments } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { useSession } from "@/hooks/use-session"
import { DocumentDeleteAlert } from "@/components/documents/document-delete-alert"
import { DocumentEditDialog } from "@/components/documents/document-edit-dialog"
import { ListPagination } from "@/components/list-pagination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@/components/ui/variants/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const SKELETON_ROWS = 8

const DATE_FORMATTER = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" })

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : DATE_FORMATTER.format(date)
}

function destinationLabel(document: Document) {
  return document.destination === "OUTRO" && document.otherDestination !== null
    ? document.otherDestination
    : DOCUMENT_DESTINATION_LABEL[document.destination]
}

/**
 * Uma página de `GET /documents` (mais recentes primeiro) — a tela busca e filtra pela API, a
 * tabela exibe e avisa a troca de página. Documento = título padronizado + protocolo.
 */
export function DocumentsTableCard({
  documents,
  pagination,
  onPageChange,
  isPending,
  isFetching,
  onRefresh,
  error,
  isFiltering = false,
  toolbar,
}: {
  documents: Document[]
  pagination: PaginationInfo | undefined
  onPageChange: (page: number) => void
  isPending: boolean
  isFetching: boolean
  onRefresh: () => void
  error: Error | null
  /** Muda o texto do estado vazio ("nenhum encontrado" em vez de "nenhum cadastrado"). */
  isFiltering?: boolean
  toolbar?: ReactNode
}) {
  const [editing, setEditing] = useState<Document | null>(null)
  const [deleting, setDeleting] = useState<Document | null>(null)
  const { claims } = useSession()
  const canDelete = claims !== null && canDeleteDocuments(claims.role)

  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Documentos cadastrados
          {pagination === undefined ? null : <Badge variant="secondary">{pagination.total}</Badge>}
        </CardTitle>
        <CardAction className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Atualizar documentos"
                  disabled={isFetching}
                  onClick={onRefresh}
                >
                  <RefreshCwIcon className={cn(isFetching && "animate-spin")} />
                </Button>
              }
            />
            <TooltipContent>Atualizar</TooltipContent>
          </Tooltip>
        </CardAction>
        {toolbar === undefined ? null : <div className="col-span-full pt-2">{toolbar}</div>}
      </CardHeader>

      <CardContent className="px-0">
        {error !== null ? (
          <div className="px-4">
            <Alert variant="destructive">
              <AlertTitle>Não foi possível carregar os documentos</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          </div>
        ) : null}

        {isPending ? (
          <div className="flex flex-col gap-2 px-4">
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        ) : null}

        {!isPending && error === null && documents.length === 0 ? (
          <div className="px-4">
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileSearchIcon />
                </EmptyMedia>
                <EmptyTitle>{isFiltering ? "Nenhum documento encontrado" : "Nenhum documento cadastrado"}</EmptyTitle>
                <EmptyDescription>
                  {isFiltering ? "Nenhum documento com esses filtros." : "Cadastre o primeiro documento ao lado."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : null}

        {documents.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Documento</TableHead>
                  <TableHead>Destino</TableHead>
                  <TableHead>Cadastro</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="pr-4 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((document) => (
                  <TableRow key={document.id}>
                    <TableCell className="py-1.5 pl-4">
                      <div className="flex max-w-72 min-w-0 flex-col">
                        <span className="truncate font-medium">{documentTitle(document)}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          Protocolo {document.protocolNumber}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-48 truncate">{destinationLabel(document)}</TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {formatDate(document.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={DOCUMENT_STATUS_BADGE[document.status]}>
                        {DOCUMENT_STATUS_LABEL[document.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex justify-end">
                        {document.pdfUrl === null ? null : (
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <a
                                  href={document.pdfUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  data-slot="button"
                                  aria-label={`Ver PDF do documento ${document.protocolNumber}`}
                                  className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                                >
                                  <FileTextIcon />
                                </a>
                              }
                            />
                            <TooltipContent>Ver PDF</TooltipContent>
                          </Tooltip>
                        )}
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Editar documento ${document.protocolNumber}`}
                                onClick={() => setEditing(document)}
                              >
                                <PencilIcon />
                              </Button>
                            }
                          />
                          <TooltipContent>Editar</TooltipContent>
                        </Tooltip>
                        {canDelete ? (
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Excluir documento ${document.protocolNumber}`}
                                  onClick={() => setDeleting(document)}
                                >
                                  <Trash2Icon />
                                </Button>
                              }
                            />
                            <TooltipContent>Excluir</TooltipContent>
                          </Tooltip>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}

        {pagination !== undefined && pagination.total > 0 ? (
          <ListPagination pagination={pagination} label="documentos" onPageChange={onPageChange} />
        ) : null}
      </CardContent>

      <DocumentEditDialog document={editing} onOpenChange={(open) => (open ? null : setEditing(null))} />
      {canDelete ? (
        <DocumentDeleteAlert document={deleting} onOpenChange={(open) => (open ? null : setDeleting(null))} />
      ) : null}
    </Card>
  )
}
