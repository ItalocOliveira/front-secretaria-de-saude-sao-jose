import { cn } from "@/lib/utils"

const BRAND_LETTERS = ["I", "C", "O", "S"]

type BrandLoaderProps = {
  /** Frase sob a marca, ex.: "Carregando indicadores…". */
  label?: string
  /** `screen` ocupa a janela inteira (antes do app existir); `section` ocupa a área de conteúdo. */
  variant?: "screen" | "section"
  className?: string
}

/**
 * Carregamento com as letras da marca ICOS em onda. Só para áreas inteiras esperando dados —
 * botões e linhas de tabela continuam com `Spinner`/`Skeleton`.
 * A animação (`animate-brand-wave`) vive no `src/index.css` e para com `prefers-reduced-motion`.
 */
export function BrandLoader({ label = "Carregando…", variant = "section", className }: BrandLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-2",
        variant === "screen" ? "min-h-svh bg-background" : "min-h-80 flex-1",
        className
      )}
    >
      <span aria-hidden className="flex font-heading text-5xl font-extrabold tracking-tight text-primary">
        {BRAND_LETTERS.map((letter, index) => (
          <span key={index} className="inline-block animate-brand-wave" style={{ animationDelay: `${index * 0.12}s` }}>
            {letter}
          </span>
        ))}
      </span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  )
}
