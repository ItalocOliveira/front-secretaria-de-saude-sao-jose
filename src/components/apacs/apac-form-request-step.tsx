import { SignalHighIcon, SignalLowIcon } from "lucide-react"

import { APAC_PRIORITY_LABEL, APAC_PRIORITY_LIST, type ApacPriority } from "@/lib/apac"
import type { ApacFormValues } from "@/lib/apac-form"
import { MAX_TEXT_LENGTH } from "@/lib/field-limits"
import { ApacAcsSelect } from "@/components/apacs/apac-acs-select"
import { ApacProcedureCombobox } from "@/components/apacs/apac-procedure-combobox"
import { ApacUnitField } from "@/components/apacs/apac-unit-field"
import { useAgentUnit } from "@/hooks/use-agent-unit"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

export function ApacFormRequestStep({
  values,
  errors,
  onChange,
}: {
  values: ApacFormValues
  errors: Set<string>
  onChange: (partial: Partial<ApacFormValues>) => void
}) {
  const agentUnit = useAgentUnit()

  return (
    <FieldGroup>
      <Field data-invalid={errors.has("procedure")}>
        <FieldLabel htmlFor="solicitacao-procedimento">
          Tipo de procedimento <span className="text-destructive">*</span>
        </FieldLabel>
        <ApacProcedureCombobox
          id="solicitacao-procedimento"
          value={values.procedure}
          invalid={errors.has("procedure")}
          onValueChange={(procedure) => onChange({ procedure: procedure ?? "" })}
        />
      </Field>

      <Field data-invalid={errors.has("acs")}>
        <FieldLabel htmlFor="solicitacao-acs">
          ACS responsável <span className="text-destructive">*</span>
        </FieldLabel>
        <ApacAcsSelect
          id="solicitacao-acs"
          value={values.acs}
          invalid={errors.has("acs")}
          onValueChange={(acs) => onChange({ acs: acs ?? "", unit: agentUnit(acs ?? "") })}
        />
        <FieldDescription>Agente Comunitário de Saúde responsável pelo paciente.</FieldDescription>
      </Field>

      <ApacUnitField id="solicitacao-unidade" value={values.unit} onValueChange={(unit) => onChange({ unit })} />

      <FieldSet>
        <FieldLegend variant="label">
          Prioridade <span className="text-destructive">*</span>
        </FieldLegend>
        {/* Só duas opções: lado a lado é mais rápido que abrir uma lista. */}
        <ToggleGroup
          variant="outline"
          spacing={2}
          className="grid w-full grid-cols-2"
          value={[values.priority]}
          onValueChange={(next: string[]) => {
            const priority = next.at(0)
            if (priority) {
              onChange({ priority: priority as ApacPriority })
            }
          }}
        >
          {APAC_PRIORITY_LIST.map((priority) => {
            const Icon = priority === "URGENTE" ? SignalHighIcon : SignalLowIcon
            return (
              <ToggleGroupItem
                key={priority}
                value={priority}
                className="h-11 gap-2 aria-pressed:border-primary aria-pressed:bg-primary/15 aria-pressed:font-semibold aria-pressed:text-foreground"
              >
                <Icon />
                {APAC_PRIORITY_LABEL[priority]}
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </FieldSet>

      <Field>
        <FieldLabel htmlFor="solicitacao-observacao">Observação</FieldLabel>
        <Textarea
          id="solicitacao-observacao"
          maxLength={MAX_TEXT_LENGTH}
          rows={3}
          value={values.note}
          onChange={(event) => onChange({ note: event.target.value })}
        />
        <FieldDescription>Opcional. Até {MAX_TEXT_LENGTH} caracteres.</FieldDescription>
      </Field>
    </FieldGroup>
  )
}
