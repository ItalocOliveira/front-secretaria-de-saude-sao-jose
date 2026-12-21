import { useState } from "react"
import { KeyRoundIcon } from "lucide-react"

import { MAX_PASSWORD_LENGTH } from "@/lib/field-limits"
import { MIN_PASSWORD_LENGTH } from "@/lib/profile"
import { useChangePassword } from "@/hooks/use-profile"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

const INITIAL = { current: "", next: "", confirmation: "" }

/** Troca de senha: pede a atual, a nova e a confirmação. As outras sessões são encerradas pela API. */
export function ProfilePasswordCard() {
  const [form, setForm] = useState(INITIAL)
  const { mutate, isPending, error, reset } = useChangePassword()

  const patch = (partial: Partial<typeof INITIAL>) => setForm((current) => ({ ...current, ...partial }))

  const tooShort = form.next !== "" && form.next.length < MIN_PASSWORD_LENGTH
  const sameAsCurrent = form.next !== "" && form.next === form.current
  const mismatch = form.confirmation !== "" && form.confirmation !== form.next
  const valid =
    form.current !== "" &&
    form.next.length >= MIN_PASSWORD_LENGTH &&
    !sameAsCurrent &&
    !mismatch &&
    form.confirmation !== ""

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!valid) {
      return
    }

    mutate(
      { currentPassword: form.current, newPassword: form.next },
      {
        onSuccess: () => {
          setForm(INITIAL)
          toast.add({
            title: "Senha alterada",
            description: "Os outros dispositivos conectados foram desconectados.",
          })
        },
      }
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Senha</CardTitle>
        <CardDescription>
          Ao trocar a senha, você continua conectado aqui e é desconectado dos demais dispositivos.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="pb-4">
          <FieldGroup>
            {error === null ? null : (
              <Alert variant="destructive">
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            )}

            <Field>
              <FieldLabel htmlFor="perfil-senha-atual">Senha atual</FieldLabel>
              <Input
                id="perfil-senha-atual"
                type="password"
                autoComplete="current-password"
                maxLength={MAX_PASSWORD_LENGTH}
                required
                disabled={isPending}
                value={form.current}
                onChange={(event) => {
                  reset()
                  patch({ current: event.target.value })
                }}
              />
            </Field>

            <Field data-invalid={tooShort || sameAsCurrent}>
              <FieldLabel htmlFor="perfil-senha-nova">Nova senha</FieldLabel>
              <Input
                id="perfil-senha-nova"
                type="password"
                autoComplete="new-password"
                maxLength={MAX_PASSWORD_LENGTH}
                required
                disabled={isPending}
                aria-invalid={tooShort || sameAsCurrent}
                value={form.next}
                onChange={(event) => patch({ next: event.target.value })}
              />
              <FieldDescription>
                {sameAsCurrent
                  ? "A nova senha deve ser diferente da atual."
                  : `Mínimo de ${MIN_PASSWORD_LENGTH} caracteres.`}
              </FieldDescription>
            </Field>

            <Field data-invalid={mismatch}>
              <FieldLabel htmlFor="perfil-senha-confirmacao">Confirmar nova senha</FieldLabel>
              <Input
                id="perfil-senha-confirmacao"
                type="password"
                autoComplete="new-password"
                maxLength={MAX_PASSWORD_LENGTH}
                required
                disabled={isPending}
                aria-invalid={mismatch}
                value={form.confirmation}
                onChange={(event) => patch({ confirmation: event.target.value })}
              />
              {mismatch ? <FieldDescription>As senhas não conferem.</FieldDescription> : null}
            </Field>
          </FieldGroup>
        </CardContent>

        <CardFooter className="justify-end">
          <Button type="submit" disabled={!valid || isPending}>
            {isPending ? <Spinner data-icon="inline-start" /> : <KeyRoundIcon data-icon="inline-start" />}
            Trocar senha
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
