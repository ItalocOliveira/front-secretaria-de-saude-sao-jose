import { useRef, useState, type ChangeEvent } from "react"
import { CameraIcon } from "lucide-react"

import type { AuthenticatedUser } from "@/api/auth"
import { USER_ROLE_LABEL } from "@/lib/apac"
import {
  AVATAR_MAX_BYTES,
  AVATAR_MIME_ACCEPT,
  PROFILE_NAME_MAX_LENGTH,
  PROFILE_NAME_MIN_LENGTH,
  isAvatarMimeType,
} from "@/lib/profile"
import { useReplaceAvatar, useUpdateProfileName } from "@/hooks/use-profile"
import { samePersonName } from "@/lib/names"
import { AvatarCropDialog } from "@/components/profile/avatar-crop-dialog"
import { UserAvatar } from "@/components/user-avatar"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

const DATE_TIME = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
})
const MEMBER_SINCE = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" })

function formatDate(format: Intl.DateTimeFormat, iso: string | undefined | null) {
  if (iso === undefined || iso === null) {
    return null
  }
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : format.format(date)
}

/** Foto, nome (editável a cada 72 h) e os dados somente leitura: cargo, município e "membro desde". */
export function ProfileDetailsCard({ me }: { me: AuthenticatedUser }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [pendingSrc, setPendingSrc] = useState<string | null>(null)
  // Instante de referência fixo na montagem (o card remonta a cada troca de nome): render puro, sem timer.
  const [now] = useState(() => Date.now())
  const [name, setName] = useState(me.name ?? "")

  const updateName = useUpdateProfileName()
  const replaceAvatar = useReplaceAvatar()

  const currentName = me.name ?? ""
  // Travado enquanto `nameChangeAvailableAt` estiver no futuro. Comparado só ao enviar/renderizar: sem timer.
  const unlockAt =
    me.nameChangeAvailableAt === null || me.nameChangeAvailableAt === undefined
      ? null
      : new Date(me.nameChangeAvailableAt)
  const locked = unlockAt !== null && unlockAt.getTime() > now
  const unlockLabel = formatDate(DATE_TIME, me.nameChangeAvailableAt)
  const trimmed = name.trim().replace(/\s+/g, " ")
  const unchanged = samePersonName(trimmed, currentName)
  const valid = trimmed.length >= PROFILE_NAME_MIN_LENGTH && trimmed.length <= PROFILE_NAME_MAX_LENGTH

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    event.target.value = ""
    if (file === null) {
      return
    }
    if (!isAvatarMimeType(file.type)) {
      toast.add({ title: "Arquivo inválido", description: "Escolha uma imagem PNG, JPEG ou WEBP." })
      return
    }
    // O recorte reduz para 512×512, então o limite de 2 MB é da saída — mas um arquivo absurdo nem vale abrir.
    if (file.size > AVATAR_MAX_BYTES * 10) {
      toast.add({ title: "Imagem muito grande", description: "Escolha uma foto menor." })
      return
    }
    // Data URL em vez de object URL: não há o que liberar depois.
    const reader = new FileReader()
    reader.onload = () => setPendingSrc(typeof reader.result === "string" ? reader.result : null)
    reader.onerror = () => toast.add({ title: "Arquivo inválido", description: "Não foi possível ler a imagem." })
    reader.readAsDataURL(file)
  }

  const handleAvatar = (blob: Blob) => {
    replaceAvatar.mutate(
      { blob, contentType: "image/jpeg" },
      {
        onSuccess: () => {
          setPendingSrc(null)
          toast.add({ title: "Foto atualizada", description: "Sua nova foto já aparece no sistema." })
        },
        onError: (error) => toast.add({ title: "Não foi possível trocar a foto", description: error.message }),
      }
    )
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (locked || unchanged || !valid) {
      return
    }
    updateName.mutate(trimmed, {
      onSuccess: (data) => {
        setName(data.name)
        toast.add({ title: "Nome atualizado", description: "Você poderá trocá-lo de novo em 72 horas." })
      },
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Meus dados</CardTitle>
        <CardDescription>Cargo e município são definidos pela gestão e não podem ser alterados aqui.</CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="flex flex-col gap-6 pb-4">
          <div className="flex items-center gap-4">
            <UserAvatar name={currentName} src={me.avatarUrl} className="size-20 text-xl" />
            <div className="flex flex-col items-start gap-1.5">
              <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                <CameraIcon data-icon="inline-start" />
                Trocar foto
              </Button>
              <p className="text-xs text-muted-foreground">PNG, JPEG ou WEBP. Você ajusta o recorte antes de salvar.</p>
              <input
                ref={fileInput}
                type="file"
                accept={AVATAR_MIME_ACCEPT}
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={handleFile}
              />
            </div>
          </div>

          <FieldGroup>
            {updateName.error === null ? null : (
              <Alert variant="destructive">
                <AlertDescription>{updateName.error.message}</AlertDescription>
              </Alert>
            )}

            <Field data-disabled={locked || undefined}>
              <FieldLabel htmlFor="perfil-nome">Nome</FieldLabel>
              <Input
                id="perfil-nome"
                autoComplete="name"
                minLength={PROFILE_NAME_MIN_LENGTH}
                maxLength={PROFILE_NAME_MAX_LENGTH}
                required
                disabled={locked || updateName.isPending}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <FieldDescription>
                {locked && unlockLabel !== null
                  ? `Você poderá alterar novamente em ${unlockLabel.replace(", ", " às ")}.`
                  : "O nome só pode ser trocado uma vez a cada 72 horas e fica em letras maiúsculas."}
              </FieldDescription>
            </Field>

            <div className="grid gap-4 sm:grid-cols-3">
              <ReadOnly label="Cargo" value={USER_ROLE_LABEL[me.role]} />
              <ReadOnly label="Município" value={me.tenant?.name ?? "—"} />
              <ReadOnly label="Membro desde" value={formatDate(MEMBER_SINCE, me.createdAt) ?? "—"} />
            </div>
          </FieldGroup>
        </CardContent>

        <CardFooter className="justify-end">
          <Button type="submit" disabled={locked || unchanged || !valid || updateName.isPending}>
            {updateName.isPending ? <Spinner data-icon="inline-start" /> : null}
            Salvar nome
          </Button>
        </CardFooter>
      </form>

      <AvatarCropDialog
        key={pendingSrc}
        src={pendingSrc}
        pending={replaceAvatar.isPending}
        onCancel={() => setPendingSrc(null)}
        onConfirm={handleAvatar}
      />
    </Card>
  )
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  )
}
