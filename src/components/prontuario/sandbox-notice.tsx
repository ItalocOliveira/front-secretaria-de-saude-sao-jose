import { useQueryClient } from "@tanstack/react-query"
import { FlaskConicalIcon, RotateCcwIcon } from "lucide-react"

import { useSession } from "@/hooks/use-session"
import { NOTIFICATIONS_QUERY_KEY } from "@/hooks/use-notifications"
import { PRONTUARIO_QUERY_KEY } from "@/hooks/use-prontuario"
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
          Pacientes, laudos e APACs são fictícios. O que você faz fica só nesta aba do navegador, some quando você sai
          ou fecha a aba e nunca vai para o banco de dados nem para a auditoria. Os anexos ficam só na memória (somem ao
          recarregar a página). Ficha de exemplo para testar: CPF 529.982.247-25.
        </p>
        <ConfirmButton
          trigger={
            <Button variant="outline" size="sm" className="mt-2">
              <RotateCcwIcon data-icon="inline-start" />
              Restaurar dados de exemplo
            </Button>
          }
          title="Restaurar os dados de exemplo?"
          description="Leituras, análises, evoluções, pendências, retornos, fichas e anexos feitos neste navegador serão apagados."
          action="Restaurar"
          onConfirm={() => {
            resetProntuarioSandbox()
            void queryClient.resetQueries({ queryKey: PRONTUARIO_QUERY_KEY })
            void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })
          }}
        />
      </AlertDescription>
    </Alert>
  )
}
