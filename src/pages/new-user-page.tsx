import { useState } from "react"
import { Link, useNavigate } from "react-router"
import { ArrowLeftIcon, UserPlusIcon } from "lucide-react"

import { USER_ROLE_LABEL, type UserRole } from "@/lib/apac"
import { MAX_NAME_LENGTH, MAX_PASSWORD_LENGTH } from "@/lib/field-limits"
import { creatableRolesFor } from "@/lib/permissions"
import { cn, formatCpf, onlyDigits } from "@/lib/utils"
import { useCreateUser } from "@/hooks/use-users"
import { useSession } from "@/hooks/use-session"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { AppHeader } from "@/components/layout/app-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@/components/ui/variants/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

const INITIAL_FORM = { name: "", cpf: "", password: "", confirmation: "", role: "" }

export function NewUserPage() {
  const navigate = useNavigate()
  const { mutate: createUser, isPending, error } = useCreateUser()
  const [form, setForm] = useState(INITIAL_FORM)
  const { claims } = useSession()
  // A rota já exige sessão; `[]` só cobre o instante em que ela expira.
  const roles = claims === null ? [] : creatableRolesFor(claims.role)

  // Derivado no render, sem `useEffect`.
  const passwordMismatch = form.confirmation !== "" && form.confirmation !== form.password
  const isValid = form.role !== "" && !passwordMismatch

  const patch = (partial: Partial<typeof INITIAL_FORM>) => setForm((current) => ({ ...current, ...partial }))

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!isValid) {
      toast.add({ title: "Revise o formulário", description: "Confirme a senha e escolha um perfil de acesso." })
      return
    }

    createUser(
      {
        name: form.name,
        cpf: form.cpf,
        password: form.password,
        role: form.role as UserRole,
      },
      {
        onSuccess: (user) => {
          toast.add({ title: "Usuário criado", description: `${user.name} já pode acessar o sistema.` })
          navigate("/usuarios")
        },
      }
    )
  }

  return (
    <>
      <AppHeader section="Novo usuário" />

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Novo usuário</h1>
          <p className="text-sm text-muted-foreground">Cria uma conta via POST /users.</p>
        </div>
        <ProntuarioSandboxNotice />

        <Card className="max-w-xl">
          {/* O `<form>` vira o container flex do Card para preservar o espaçamento entre header/content/footer. */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-(--card-spacing)">
            <CardHeader>
              <CardTitle>Dados de acesso</CardTitle>
              <CardDescription>O CPF é a credencial de login e precisa ser único.</CardDescription>
            </CardHeader>

            <CardContent>
              <FieldGroup>
                {error === null ? null : (
                  <Alert variant="destructive">
                    <AlertTitle>Não foi possível criar a conta</AlertTitle>
                    <AlertDescription>{error.message}</AlertDescription>
                  </Alert>
                )}

                <Field>
                  <FieldLabel htmlFor="usuario-nome">Nome completo</FieldLabel>
                  <Input
                    id="usuario-nome"
                    maxLength={MAX_NAME_LENGTH}
                    autoComplete="name"
                    required
                    disabled={isPending}
                    value={form.name}
                    onChange={(event) => patch({ name: event.target.value })}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="usuario-cpf">CPF</FieldLabel>
                  <Input
                    id="usuario-cpf"
                    inputMode="numeric"
                    placeholder="000.000.000-00"
                    maxLength={14}
                    required
                    disabled={isPending}
                    value={formatCpf(form.cpf)}
                    onChange={(event) => patch({ cpf: onlyDigits(event.target.value, 11) })}
                  />
                  <FieldDescription>Somente números. O CPF identifica a conta no login.</FieldDescription>
                </Field>

                <Field>
                  <FieldLabel htmlFor="usuario-perfil">Perfil de acesso</FieldLabel>
                  <Select
                    value={form.role || null}
                    onValueChange={(role: string | null) => patch({ role: role ?? "" })}
                  >
                    <SelectTrigger id="usuario-perfil" className="w-full" disabled={isPending}>
                      <SelectValue placeholder="Selecione o perfil">
                        {(role: string | null) => (role ? USER_ROLE_LABEL[role as UserRole] : "Selecione o perfil")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {roles.map((role) => (
                          <SelectItem key={role} value={role}>
                            {USER_ROLE_LABEL[role]}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldDescription>
                    Define o que a conta pode acessar — a API valida em cada requisição.
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel htmlFor="usuario-senha">Senha</FieldLabel>
                  <Input
                    id="usuario-senha"
                    maxLength={MAX_PASSWORD_LENGTH}
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={isPending}
                    value={form.password}
                    onChange={(event) => patch({ password: event.target.value })}
                  />
                </Field>

                <Field data-invalid={passwordMismatch}>
                  <FieldLabel htmlFor="usuario-confirmacao">Confirmar senha</FieldLabel>
                  <Input
                    id="usuario-confirmacao"
                    maxLength={MAX_PASSWORD_LENGTH}
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={isPending}
                    aria-invalid={passwordMismatch}
                    value={form.confirmation}
                    onChange={(event) => patch({ confirmation: event.target.value })}
                  />
                  {passwordMismatch ? <FieldDescription>As senhas não conferem.</FieldDescription> : null}
                </Field>
              </FieldGroup>
            </CardContent>

            <CardFooter className="justify-end gap-2">
              {/* Link não tem `disabled`: enquanto salva, `aria-disabled` + fora do Tab + clique cancelado. */}
              <Link
                to="/usuarios"
                data-slot="button"
                aria-disabled={isPending}
                tabIndex={isPending ? -1 : undefined}
                onClick={(event) => {
                  if (isPending) event.preventDefault()
                }}
                className={cn(buttonVariants({ variant: "ghost" }), isPending && "pointer-events-none opacity-50")}
              >
                <ArrowLeftIcon data-icon="inline-start" />
                Voltar
              </Link>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Spinner data-icon="inline-start" /> : <UserPlusIcon data-icon="inline-start" />}
                Criar conta
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </>
  )
}
