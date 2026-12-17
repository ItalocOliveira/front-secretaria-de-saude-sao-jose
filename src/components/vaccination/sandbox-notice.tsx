import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { FlaskConicalIcon, RotateCcwIcon } from "lucide-react"

import { NOTIFICATIONS_QUERY_KEY } from "@/hooks/use-notifications"
import { useSession } from "@/hooks/use-session"
import { VACCINATION_QUERY_KEY } from "@/hooks/use-vaccination"
import { VACCINATION_SANDBOX_ROLES } from "@/lib/permissions"
import { resetVaccinationSandbox } from "@/lib/vaccination-sandbox"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/**
 * Aviso do modo de teste (`VACCINATION_SANDBOX_ROLES`): o que o tester faz fica só neste navegador. Aparece só
 * para esses cargos, com a opção de voltar aos dados de exemplo.
 */
export function SandboxNotice() {
  const { claims } = useSession()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)

  if (claims === null || !VACCINATION_SANDBOX_ROLES.includes(claims.role)) {
    return null
  }

  const reset = () => {
    resetVaccinationSandbox()
    void queryClient.invalidateQueries({ queryKey: VACCINATION_QUERY_KEY })
    void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })
    setOpen(false)
  }

  return (
    <Alert>
      <FlaskConicalIcon />
      <AlertTitle>Modo de teste</AlertTitle>
      <AlertDescription>
        <p>
          Tudo o que você faz neste módulo fica salvo só nesta aba do navegador, some quando você sai ou fecha a aba e
          nunca vai para o banco de dados, nem entra na auditoria. CPF e CNS das crianças são conferidos, mas não são
          guardados.
        </p>
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogTrigger
            render={
              <Button variant="outline" size="sm" className="mt-2">
                <RotateCcwIcon data-icon="inline-start" />
                Restaurar dados de exemplo
              </Button>
            }
          />
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Restaurar os dados de exemplo?</AlertDialogTitle>
              <AlertDialogDescription>
                Crianças, agendamentos, profissionais e mudanças no calendário feitos neste navegador serão apagados e
                substituídos pelos dados de exemplo.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={reset}>
                Restaurar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </AlertDescription>
    </Alert>
  )
}
