import type { DateRange } from "react-day-picker"

import { ALL } from "@/lib/apac-filters"

/**
 * Domínio de Documents (Documentos e protocolos, antigos "Ofícios") — espelha os enums do
 * contrato em `.docs/api-backend.md`.
 *
 * `erasableSyntaxOnly` proíbe `enum`, então os valores vivem em `const objects`
 * e os tipos são derivados deles.
 */

export const DOCUMENT_DESTINATION = {
  COMPRAS: "COMPRAS",
  EDUCACAO: "EDUCACAO",
  FINANCAS: "FINANCAS",
  RH: "RH",
  CAMARA_DOS_VEREADORES: "CAMARA_DOS_VEREADORES",
  PROMOTORIA: "PROMOTORIA",
  OUTRO: "OUTRO",
} as const

export type DocumentDestination = (typeof DOCUMENT_DESTINATION)[keyof typeof DOCUMENT_DESTINATION]

export const DOCUMENT_STATUS = {
  SOLICITADO: "SOLICITADO",
  ATENDIDO: "ATENDIDO",
  NEGADO: "NEGADO",
  FINALIZADO: "FINALIZADO",
} as const

export type DocumentStatus = (typeof DOCUMENT_STATUS)[keyof typeof DOCUMENT_STATUS]

export const DOCUMENT_DESTINATION_LABEL: Record<DocumentDestination, string> = {
  COMPRAS: "Compras",
  EDUCACAO: "Educação",
  FINANCAS: "Finanças",
  RH: "RH",
  CAMARA_DOS_VEREADORES: "Câmara dos Vereadores",
  PROMOTORIA: "Promotoria",
  OUTRO: "Outro",
}

export const DOCUMENT_STATUS_LABEL: Record<DocumentStatus, string> = {
  SOLICITADO: "Solicitado",
  ATENDIDO: "Atendido",
  NEGADO: "Negado",
  FINALIZADO: "Finalizado",
}

/** Variante de `Badge` de cada situação — tons pastel, como no almoxarifado (Solicitado amarelo, Atendido verde). */
export const DOCUMENT_STATUS_BADGE: Record<
  DocumentStatus,
  "warning-soft" | "success-soft" | "destructive-soft" | "secondary"
> = {
  SOLICITADO: "warning-soft",
  ATENDIDO: "success-soft",
  NEGADO: "destructive-soft",
  FINALIZADO: "secondary",
}

export const DOCUMENT_DESTINATION_LIST = Object.values(DOCUMENT_DESTINATION)
export const DOCUMENT_STATUS_LIST = Object.values(DOCUMENT_STATUS)

/** MIME aceito pelo bucket — a API salva o objeto do documento como PDF. */
export const DOCUMENT_PDF_MIME = "application/pdf"

// ---------------------------------------------------------------------------
// Tipo e número do documento — comunicado `.docs/att-backend/2026-12-01-tipos-documentos.md`
// ---------------------------------------------------------------------------

export const DOCUMENT_TYPE = {
  MEMORANDO: "MEMORANDO",
  OFICIO: "OFICIO",
  OFICIO_CIRCULAR: "OFICIO_CIRCULAR",
  COMUNICACAO_INTERNA: "COMUNICACAO_INTERNA",
  REQUERIMENTO: "REQUERIMENTO",
  DESPACHO: "DESPACHO",
  PORTARIA: "PORTARIA",
  RELATORIO: "RELATORIO",
  SOLICITACAO: "SOLICITACAO",
  NOTIFICACAO: "NOTIFICACAO",
  OUTRO: "OUTRO",
} as const

export type DocumentType = (typeof DOCUMENT_TYPE)[keyof typeof DOCUMENT_TYPE]

export const DOCUMENT_TYPE_LIST = Object.values(DOCUMENT_TYPE)

/** Rótulos sugeridos pelo backend — Select do cadastro, da edição e do filtro. */
export const DOCUMENT_TYPE_LABEL: Record<DocumentType, string> = {
  MEMORANDO: "Memorando",
  OFICIO: "Ofício",
  OFICIO_CIRCULAR: "Ofício Circular",
  COMUNICACAO_INTERNA: "Comunicação Interna (CI)",
  REQUERIMENTO: "Requerimento",
  DESPACHO: "Despacho",
  PORTARIA: "Portaria",
  RELATORIO: "Relatório",
  SOLICITACAO: "Solicitação",
  NOTIFICACAO: "Notificação",
  OUTRO: "Outro",
}

/** `other_type` aceita até 200 caracteres na API. */
export const MAX_DOCUMENT_OTHER_TYPE_LENGTH = 200

/**
 * Prévia da identificação antes de a API responder ("MEMORANDO", "ATA DE REUNIÃO") — o número
 * só existe depois do cadastro. Imita o que a API grava: tipo em maiúsculas, sem acento só no
 * código (o rótulo mantém). `""` enquanto falta o tipo ou o texto de "Outro".
 */
export function documentTypePreview(type: DocumentType | "", otherType: string) {
  if (type === "") return ""
  if (type === DOCUMENT_TYPE.OUTRO) return otherType.trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR")
  return DOCUMENT_TYPE_LABEL[type].toLocaleUpperCase("pt-BR")
}

/** Como o tipo abre o título da tabela ("Memorando nº 158"); a CI fica só com a sigla. */
const DOCUMENT_TYPE_TITLE: Record<Exclude<DocumentType, "OUTRO">, string> = {
  ...DOCUMENT_TYPE_LABEL,
  COMUNICACAO_INTERNA: "CI",
}

const sentenceCase = (value: string) =>
  value.charAt(0).toLocaleUpperCase("pt-BR") + value.slice(1).toLocaleLowerCase("pt-BR")

/**
 * Título da tabela no padrão da issue #71 ("Memorando nº 158", "Ata de reunião nº 1"). Documento
 * sem número (antigos, migrados para `OUTRO` com o nome em `other_type`) usa a `identification`
 * da API como veio ("MEMO:157").
 */
export function documentTitle(document: {
  type: DocumentType
  otherType: string | null
  documentNumber: number | null
  identification: string
}) {
  if (document.documentNumber === null) return document.identification
  const prefix =
    document.type === DOCUMENT_TYPE.OUTRO
      ? sentenceCase(document.otherType ?? DOCUMENT_TYPE_LABEL.OUTRO)
      : DOCUMENT_TYPE_TITLE[document.type]
  return `${prefix} nº ${document.documentNumber}`
}

// ---------------------------------------------------------------------------
// Filtros da listagem
// ---------------------------------------------------------------------------

export type DocumentsFiltersValue = {
  /** Número do documento ou protocolo. */
  search: string
  type: DocumentType | typeof ALL
  destination: DocumentDestination | typeof ALL
  status: DocumentStatus | typeof ALL
  /** Período de cadastro. */
  period: DateRange | undefined
}

export const EMPTY_DOCUMENTS_FILTERS: DocumentsFiltersValue = {
  search: "",
  type: ALL,
  destination: ALL,
  status: ALL,
  period: undefined,
}

export function isDocumentsFiltersDirty(value: DocumentsFiltersValue) {
  return (
    value.search !== "" ||
    value.type !== ALL ||
    value.destination !== ALL ||
    value.status !== ALL ||
    value.period !== undefined
  )
}
