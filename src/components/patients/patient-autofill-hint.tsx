import type { PatientAutofillState } from "@/hooks/use-patient-autofill"
import { FieldDescription } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"

/** Situação do preenchimento automático, logo abaixo dos campos de documento. */
export function PatientAutofillHint({ state, className }: { state: PatientAutofillState; className?: string }) {
  return (
    <FieldDescription className={className} aria-live="polite">
      {state.error !== null ? (
        <span className="text-destructive">{state.error}</span>
      ) : state.status === "searching" ? (
        <span className="inline-flex items-center gap-2">
          <Spinner />
          Buscando o cadastro…
        </span>
      ) : state.status === "found" ? (
        "Paciente já cadastrado: os dados foram preenchidos. Confira antes de salvar."
      ) : (
        "Com o CPF ou o CNS completo, os dados de quem já tem cadastro são preenchidos."
      )}
    </FieldDescription>
  )
}
