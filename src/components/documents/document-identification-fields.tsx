import {
  DOCUMENT_TYPE,
  DOCUMENT_TYPE_LABEL,
  DOCUMENT_TYPE_LIST,
  MAX_DOCUMENT_OTHER_TYPE_LENGTH,
  documentTypePreview,
  type DocumentType,
} from "@/lib/document"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type DocumentIdentificationValue = {
  type: DocumentType | ""
  otherType: string
}

/** Documento já cadastrado (edição): a prévia parte da identificação que a API devolveu. */
type CurrentDocument = {
  type: DocumentType
  otherType: string | null
  documentNumber: number | null
  identification: string
}

/** O que muda na identificação com o tipo escolhido — o número sempre vem da API. */
function describePreview(value: DocumentIdentificationValue, current: CurrentDocument | undefined) {
  const preview = documentTypePreview(value.type, value.otherType)
  if (preview === "") return { text: current?.identification ?? null, pending: null, renumbers: false }
  if (current === undefined) return { text: `${preview} Nº`, pending: "gerado ao cadastrar", renumbers: false }
  if (value.type !== current.type) return { text: `${preview} Nº`, pending: "novo número ao salvar", renumbers: true }
  if (value.type !== DOCUMENT_TYPE.OUTRO) return { text: current.identification, pending: null, renumbers: false }
  // Mesmo "Outro" com texto novo: a API troca o texto e mantém o número (antigos seguem sem número).
  const text = current.documentNumber === null ? preview : `${preview} Nº ${current.documentNumber}`
  return { text, pending: null, renumbers: false }
}

/**
 * Tipo do documento (e o texto de "Outro") com a prévia da identificação ("MEMORANDO Nº 158").
 * Não há campo de número: a API numera por tipo e por ano, e a contagem volta a 1 em janeiro.
 */
export function DocumentIdentificationFields({
  idPrefix,
  value,
  onValueChange,
  current,
  disabled = false,
  validating = false,
}: {
  idPrefix: string
  value: DocumentIdentificationValue
  onValueChange: (value: DocumentIdentificationValue) => void
  /** Só na edição. */
  current?: CurrentDocument
  disabled?: boolean
  validating?: boolean
}) {
  const isOther = value.type === DOCUMENT_TYPE.OUTRO
  const typeMissing = value.type === ""
  const otherTypeMissing = isOther && value.otherType.trim() === ""
  const preview = describePreview(value, current)

  return (
    <>
      <Field data-invalid={validating && typeMissing}>
        <FieldLabel htmlFor={`${idPrefix}-tipo`}>Tipo de documento</FieldLabel>
        <Select
          value={value.type || null}
          onValueChange={(type: string | null) =>
            onValueChange({
              type: (type ?? "") as DocumentType | "",
              otherType: type === DOCUMENT_TYPE.OUTRO ? value.otherType : "",
            })
          }
        >
          <SelectTrigger
            id={`${idPrefix}-tipo`}
            className="w-full"
            disabled={disabled}
            aria-invalid={validating && typeMissing}
          >
            <SelectValue placeholder="Selecione o tipo">
              {(type: string | null) => (type ? DOCUMENT_TYPE_LABEL[type as DocumentType] : "Selecione o tipo")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {DOCUMENT_TYPE_LIST.map((type) => (
                <SelectItem key={type} value={type}>
                  {DOCUMENT_TYPE_LABEL[type]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {preview.renumbers ? (
          <FieldDescription>
            Ao trocar o tipo, o documento recebe o próximo número do tipo novo. O protocolo não muda.
          </FieldDescription>
        ) : null}
      </Field>

      {isOther ? (
        <Field data-invalid={validating && otherTypeMissing}>
          <FieldLabel htmlFor={`${idPrefix}-outro-tipo`}>Qual tipo de documento?</FieldLabel>
          <Input
            id={`${idPrefix}-outro-tipo`}
            placeholder="Ex.: Ata de reunião"
            maxLength={MAX_DOCUMENT_OTHER_TYPE_LENGTH}
            required
            disabled={disabled}
            aria-invalid={validating && otherTypeMissing}
            value={value.otherType}
            onChange={(event) => onValueChange({ ...value, otherType: event.target.value })}
          />
        </Field>
      ) : null}

      <div className="flex flex-col gap-1 rounded-lg bg-muted px-3 py-2.5" aria-live="polite">
        <span className="text-xs text-muted-foreground">Identificação automática do documento</span>
        {preview.text === null ? (
          <span className="text-sm text-muted-foreground">Escolha o tipo do documento.</span>
        ) : (
          <span className="font-semibold tracking-wide">
            {preview.text}
            {preview.pending === null ? null : (
              <span className="font-normal text-muted-foreground"> {preview.pending}</span>
            )}
          </span>
        )}
        {current === undefined ? (
          <span className="text-xs text-muted-foreground">O número é contado por tipo e recomeça em 1 a cada ano.</span>
        ) : null}
      </div>
    </>
  )
}
