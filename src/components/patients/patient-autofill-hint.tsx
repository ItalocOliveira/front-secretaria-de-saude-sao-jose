import type { PatientAutofillState } from "@/hooks/use-patient-autofill"
import { FieldDescription } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

/** Situação do preenchimento automático, logo abaixo dos campos de documento. */
export function PatientAutofillHint({
  state,
  className,
  hideIdle = false,
}: {
  state: PatientAutofillState
  className?: string
  /** Sem o texto de orientação antes da busca. */
  hideIdle?: boolean
}) {
  const silent = hideIdle && state.error === null && state.status === "idle"

  return (
    // Escondido só visualmente: a região `aria-live` precisa continuar na tela para anunciar a busca.
    <FieldDescription className={cn(className, silent && "sr-only")} aria-live="polite">
      {state.error !== null ? (
        <span className="text-destructive">{state.error}</span>
      ) : state.status === "searching" ? (
        <span className="inline-flex items-center gap-2">
          <Spinner />
          Buscando o cadastro…
        </span>
      ) : state.status === "suggested" ? (
        "Paciente já cadastrado: pressione Tab ou clique fora do campo para preencher."
      ) : state.status === "found" ? (
        "Paciente já cadastrado: os dados foram preenchidos. Confira antes de salvar."
      ) : silent ? null : (
        "Com o CPF ou o CNS completo, os dados de quem já tem cadastro são preenchidos."
      )}
    </FieldDescription>
  )
}
