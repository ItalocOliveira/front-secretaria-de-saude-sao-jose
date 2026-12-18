import { ApiError } from "@/api/client"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

/**
 * Mensagem de uma mutação que falhou. `409` quer dizer "mudou": o painel já recarregou a ficha
 * (`useReloadOnConflict`), então o aviso diz isso.
 */
export function MutationError({ error, title }: { error: Error | null; title: string }) {
  if (error === null) return null
  const stale = error instanceof ApiError && error.status === 409
  return (
    <Alert variant="destructive">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        {error.message}
        {stale ? " Os dados foram atualizados com o estado mais recente." : ""}
      </AlertDescription>
    </Alert>
  )
}
