import { FileSearchIcon, UploadIcon } from "lucide-react"

import type { LabSearchItem } from "@/api/laboratory"
import { useLabAccess } from "@/hooks/use-laboratory-access"
import { useOpenOrderReport, useReloadOnConflict } from "@/hooks/use-laboratory"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

/**
 * O próximo passo do laudo, direto na linha da tela "Laudos". "Ver laudo" abre o PDF em outra aba; com mais de um PDF
 * liberado (ou nenhum), e para enviar ou revisar, abre a ficha já na aba "Laudos".
 */
export function OrderReportAction({ row, onOpenReports }: { row: LabSearchItem; onOpenReports: () => void }) {
  const { reports: canReport, release: canRelease } = useLabAccess()
  const open = useOpenOrderReport()
  const onConflict = useReloadOnConflict()

  if (!canReport) return null

  const blocked = row.state === "CANCELADO" || row.state === "AUSENTE"
  const waitingReview = row.review === "AGUARDANDO_REVISAO"
  const missing = row.review === "SEM_LIBERACAO"
  if (missing && blocked) return null

  const label = missing ? "Enviar PDF" : waitingReview && canRelease ? "Revisar" : "Ver laudo"
  const Icon = missing ? UploadIcon : FileSearchIcon

  return (
    <Button
      size="sm"
      variant={label === "Ver laudo" ? "outline" : "default"}
      disabled={open.isPending}
      onClick={(event) => {
        event.stopPropagation()
        if (missing || waitingReview) {
          onOpenReports()
          return
        }
        open.mutate(row.id, {
          onSuccess: (opened) => {
            if (!opened) onOpenReports()
          },
          onError: (error) => {
            toast.add({ title: "Não foi possível abrir o laudo", description: error.message })
            onConflict(error)
          },
        })
      }}
    >
      {open.isPending ? <Spinner data-icon="inline-start" /> : <Icon data-icon="inline-start" />}
      {label}
    </Button>
  )
}
