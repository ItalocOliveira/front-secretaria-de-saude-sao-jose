import type { ReactNode } from "react"

/** Bloco com título discreto, usado no detalhe e na edição da APAC para agrupar os campos. */
export function ApacSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  )
}
