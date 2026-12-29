import type { HealthAgentDto } from "@/api/catalog"
import { useDeleteHealthAgent } from "@/hooks/use-catalog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

/** Confirmação de `DELETE /health-agents/:id`. O `409` (ACS com APAC) fica no próprio diálogo. */
export function HealthAgentDeleteAlert({ agent, onClose }: { agent: HealthAgentDto; onClose: () => void }) {
  const { mutate, isPending, error } = useDeleteHealthAgent()

  const confirm = () =>
    mutate(agent.id, {
      onSuccess: () => {
        toast.add({ title: "ACS excluído", description: agent.name })
        onClose()
      },
    })

  return (
    <AlertDialog open onOpenChange={(open) => (open || isPending ? null : onClose())}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir o ACS {agent.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Essa ação não pode ser desfeita. Um ACS com APAC não pode ser excluído: desative na edição.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error === null ? null : (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível excluir</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={isPending} onClick={confirm}>
            {isPending ? <Spinner data-icon="inline-start" /> : null}
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
