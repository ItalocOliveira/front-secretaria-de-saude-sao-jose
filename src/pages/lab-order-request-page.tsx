import { useState } from "react"
import { CircleCheckIcon, PlusIcon } from "lucide-react"

import { codeOrNumber } from "@/lib/code"
import { AppHeader } from "@/components/layout/app-header"
import { OrderFormDialog } from "@/components/laboratory/order-form-dialog"
import { LaboratorySandboxNotice } from "@/components/laboratory/sandbox-notice"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/**
 * "Pedir exames", para quem cria ficha do laboratório mas não a consulta (`LABORATORY_ORDER_ONLY_ROLES`, comunicado
 * 2026-12-30-quem-cria-ficha): ao salvar, mostra o código e não abre a ficha.
 */
export function LabOrderRequestPage() {
  const [creating, setCreating] = useState(false)
  const [savedCode, setSavedCode] = useState<string | null>(null)

  return (
    <>
      <AppHeader section="Laboratório" page="Pedir exames" />

      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">Pedir exames</h1>
          <p className="text-muted-foreground">Cadastre a ficha de exames do paciente para o laboratório.</p>
        </div>
        <LaboratorySandboxNotice />

        {savedCode === null ? null : (
          <Alert>
            <CircleCheckIcon />
            <AlertTitle>Ficha {savedCode} cadastrada</AlertTitle>
            <AlertDescription>
              Anote o código e informe ao paciente. O laboratório segue com o atendimento; a ficha não é consultada por
              aqui.
            </AlertDescription>
          </Alert>
        )}

        <Button className="self-start" onClick={() => setCreating(true)}>
          <PlusIcon data-icon="inline-start" />
          Nova ficha de exames
        </Button>

        {creating ? (
          <OrderFormDialog
            open={creating}
            onOpenChange={setCreating}
            onSaved={({ number, code }) => setSavedCode(codeOrNumber(code, number, "#"))}
          />
        ) : null}
      </div>
    </>
  )
}
