import { useQueryClient } from "@tanstack/react-query"
import { FlaskConicalIcon, RotateCcwIcon } from "lucide-react"

import { useSession } from "@/hooks/use-session"
import { resetAdminSandbox } from "@/lib/admin-sandbox"
import { resetDocumentsSandbox } from "@/lib/documents-sandbox"
import { resetItensSandbox } from "@/lib/itens-sandbox"
import { resetVaccinationSandbox } from "@/lib/vaccination-sandbox"
import { PRONTUARIO_SANDBOX_ROLES } from "@/lib/permissions"
import { resetProntuarioSandbox } from "@/lib/prontuario-sandbox"
import { ConfirmButton } from "@/components/prontuario/shared"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/** Aviso do modo de teste (`PRONTUARIO_SANDBOX_ROLES`), com a volta aos dados de exemplo. */
export function ProntuarioSandboxNotice() {
  const { claims } = useSession()
  const queryClient = useQueryClient()

  if (claims === null || !PRONTUARIO_SANDBOX_ROLES.includes(claims.role)) {
    return null
  }

  return (
    <Alert>
      <FlaskConicalIcon />
      <AlertTitle>Modo de teste</AlertTitle>
      <AlertDescription>
        <p>
          Todos os dados são fictícios. O que você faz fica só nesta aba do navegador, some quando você sai ou fecha a
          aba e nunca vai para o banco de dados nem para a auditoria. Os anexos ficam só na memória (somem ao recarregar
          a página). Ficha de exemplo para testar: CPF 529.982.247-25. CPF e senha digitados são descartados.
        </p>
        <ConfirmButton
          trigger={
            <Button variant="outline" size="sm" className="mt-2">
              <RotateCcwIcon data-icon="inline-start" />
              Restaurar dados de exemplo
            </Button>
          }
          title="Restaurar os dados de exemplo?"
          description="Tudo o que foi feito neste navegador, em qualquer módulo, será apagado."
          action="Restaurar"
          onConfirm={() => {
            resetProntuarioSandbox()
            resetAdminSandbox()
            resetItensSandbox()
            resetDocumentsSandbox()
            resetVaccinationSandbox()
            // Só há dados de teste no cache: recarrega tudo menos o município.
            void queryClient.resetQueries({ predicate: (query) => query.queryKey[0] !== "auth" })
          }}
        />
      </AlertDescription>
    </Alert>
  )
}
