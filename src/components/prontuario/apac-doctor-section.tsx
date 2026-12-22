import { useState } from "react"
import { SendIcon } from "lucide-react"

import type { Apac } from "@/api/apacs"
import { ApacSection } from "@/components/apacs/apac-section"
import { ApacReviewHistory } from "@/components/prontuario/apac-review-history"
import { ForwardDialog, type ForwardTarget } from "@/components/prontuario/forward-dialog"
import { Button } from "@/components/ui/button"

/** No detalhe da APAC: "Encaminhar ao médico" e o histórico de pendências (só `canUseProntuario`). */
export function ApacDoctorSection({ apac }: { apac: Apac }) {
  const [target, setTarget] = useState<ForwardTarget | null>(null)

  return (
    <ApacSection title="Pendências com o médico">
      <ApacReviewHistory
        apacId={apac.id}
        onRequestMore={(id) => setTarget({ mode: "more", id, apacId: apac.id, label: apac.name })}
      />
      <Button
        variant="outline"
        className="self-start"
        onClick={() => setTarget({ mode: "forward", id: apac.id, label: apac.name })}
      >
        <SendIcon data-icon="inline-start" />
        Encaminhar ao médico
      </Button>
      <ForwardDialog target={target} onClose={() => setTarget(null)} />
    </ApacSection>
  )
}
