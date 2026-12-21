import { useCallback, useEffect, useRef, useState } from "react"
import { useIsFetching } from "@tanstack/react-query"

import { firstName } from "@/lib/names"
import { cn } from "@/lib/utils"
import { useAuthenticatedUser } from "@/hooks/use-auth"
import { useSession } from "@/hooks/use-session"
import { useTenantName } from "@/hooks/use-tenant"

/** Versionado como o token: formato novo, chave nova. Guarda só `id:exp` da sessão — nada sensível. */
const STORAGE_KEY = "icos.welcome.v1"
/** Tempo mínimo da abertura, mesmo com os dados já prontos. */
const MIN_INTRO_MS = 1500
/** Teto da espera pelos dados: depois disso a abertura sai e cada tela mostra o próprio carregamento. */
const MAX_WAIT_MS = 10_000
const BRAND_LETTERS = ["I", "C", "O", "S"]

function readSeenMarker() {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function writeSeenMarker(marker: string) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, marker)
  } catch {
    // Sem storage a abertura pode repetir no F5: degrada, não quebra.
  }
}

/**
 * Abertura depois do login: a marca ICOS entra letra a letra, cumprimenta pelo primeiro nome
 * e, se as telas ainda estiverem buscando dados, vira o carregador em onda. Na saída, a marca
 * desliza até o "ICOS" da sidebar (`data-icos-brand`). Desenho aprovado na prévia de 05/12.
 *
 * Uma vez por login: o marcador `id:login` muda a cada login, então F5 e a troca de senha não repetem e um novo
 * login repete. Clique ou qualquer tecla pula.
 */
export function WelcomeSplash() {
  const { claims, loginId } = useSession()
  // Por login, não por token: trocar a senha renova o token da mesma sessão e não repete a abertura.
  const marker = claims === null ? null : `${claims.id}:${loginId ?? claims.exp}`
  const [seenMarker, setSeenMarker] = useState(readSeenMarker)

  const finish = useCallback(() => {
    if (marker === null) {
      return
    }
    writeSeenMarker(marker)
    setSeenMarker(marker)
  }, [marker])

  if (marker === null || seenMarker === marker) {
    return null
  }

  return <WelcomeOverlay onDone={finish} />
}

function WelcomeOverlay({ onDone }: { onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const brandRef = useRef<HTMLSpanElement>(null)
  const greetingRef = useRef<HTMLDivElement>(null)

  const tenantName = useTenantName()
  // Enquanto o `/auth/me` não responde, a saudação nem aparece — senão pisca "Boas-vindas" sem o nome.
  const { data: me, isPending: mePending } = useAuthenticatedUser()
  const name = me?.name === undefined ? "" : firstName(me.name)
  const fetching = useIsFetching()

  const [minElapsed, setMinElapsed] = useState(false)
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    const min = setTimeout(() => setMinElapsed(true), MIN_INTRO_MS)
    const max = setTimeout(() => setTimedOut(true), MAX_WAIT_MS)
    return () => {
      clearTimeout(min)
      clearTimeout(max)
    }
  }, [])

  // Pular: qualquer tecla (o clique fica no próprio overlay).
  useEffect(() => {
    window.addEventListener("keydown", onDone)
    return () => window.removeEventListener("keydown", onDone)
  }, [onDone])

  // A saída é definitiva: um refetch que comece durante o deslizamento não pode trazer a abertura de volta.
  const [exiting, setExiting] = useState(false)
  if (!exiting && minElapsed && (fetching === 0 || timedOut)) {
    setExiting(true)
  }
  const phase = exiting ? "exit" : minElapsed ? "loading" : "enter"

  useEffect(() => {
    if (phase !== "exit") {
      return
    }

    const root = rootRef.current
    const brand = brandRef.current
    if (root === null || brand === null) {
      return
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    // Sidebar recolhida (só ícones) ou no celular (Sheet fechado): sem destino visível, sai com fade.
    const target = document.querySelector<HTMLElement>("[data-icos-brand]")
    const to = target?.getBoundingClientRect()
    let animations: Animation[]

    if (reduced || target === null || to === undefined || to.width === 0 || to.height === 0) {
      animations = [
        root.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: reduced ? 200 : 350,
          easing: "ease-out",
          fill: "forwards",
        }),
      ]
    } else {
      const from = brand.getBoundingClientRect()
      const scale = to.height / from.height
      target.style.visibility = "hidden"

      animations = [
        brand.animate(
          [
            { transform: "translate(0, 0) scale(1)", color: getComputedStyle(brand).color },
            {
              transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${scale})`,
              color: getComputedStyle(target).color,
            },
          ],
          { duration: 650, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" }
        ),
        root.animate(
          [{ backgroundColor: getComputedStyle(root).backgroundColor }, { backgroundColor: "transparent" }],
          {
            duration: 550,
            delay: 150,
            easing: "ease-in",
            fill: "forwards",
          }
        ),
      ]
      if (greetingRef.current !== null) {
        animations.push(
          greetingRef.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" })
        )
      }
    }

    let cancelled = false
    Promise.all(animations.map((animation) => animation.finished))
      .then(() => {
        if (!cancelled) {
          onDone()
        }
      })
      .catch(() => {
        // Animação cancelada (desmontou no meio): nada a fazer.
      })

    return () => {
      cancelled = true
      animations.forEach((animation) => animation.cancel())
      if (target !== null) {
        target.style.visibility = ""
      }
    }
  }, [phase, onDone])

  return (
    // z-index explícito: overlay próprio, precisa ficar acima da sidebar (`fixed`) e do conteúdo.
    <div
      ref={rootRef}
      role="status"
      aria-live="polite"
      onClick={onDone}
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-3.5 bg-background"
    >
      <span
        ref={brandRef}
        aria-hidden
        className="flex origin-top-left font-heading text-6xl font-extrabold tracking-tight text-primary"
      >
        {BRAND_LETTERS.map((letter, index) => (
          <span
            key={index}
            className={cn(
              "inline-block",
              phase === "enter" && "animate-brand-enter",
              phase === "loading" && "animate-brand-wave"
            )}
            style={{ animationDelay: `${index * (phase === "loading" ? 0.12 : 0.08)}s` }}
          >
            {letter}
          </span>
        ))}
      </span>
      <span className="sr-only">ICOS</span>

      <div ref={greetingRef} className="flex flex-col items-center gap-0.5 text-center">
        {/* Altura reservada: a linha do município não pula quando a saudação chega. */}
        <strong
          key={mePending ? "pending" : "ready"}
          className="min-h-7 animate-welcome-fade-in text-lg font-semibold [animation-delay:0.5s]"
        >
          {mePending ? null : name === "" ? "Boas-vindas" : `Boas-vindas, ${name}`}
        </strong>
        {tenantName === undefined ? null : (
          <span className="animate-welcome-fade-in text-sm text-muted-foreground [animation-delay:0.6s]">
            Secretaria de Saúde de {tenantName}
          </span>
        )}
      </div>

      <span className="min-h-5 text-sm text-muted-foreground">
        {phase === "loading" ? <span className="animate-welcome-fade-in">Carregando…</span> : null}
      </span>

      <span className="absolute bottom-5 text-xs text-muted-foreground">
        Clique ou pressione qualquer tecla para pular
      </span>
    </div>
  )
}
