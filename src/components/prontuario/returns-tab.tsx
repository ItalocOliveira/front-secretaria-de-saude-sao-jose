import { useState } from "react"

import type { ReturnSide } from "@/api/returns"
import { useSession } from "@/hooks/use-session"
import { PRONTUARIO_ROLES, RETURN_RECEPTION_ROLES } from "@/lib/permissions"
import { ReturnList } from "@/components/returns/return-list"
import { ReturnRequestButton } from "@/components/returns/return-request-dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

/**
 * Prontuário → Retornos: a lista com filtros. O médico vê os pedidos dele; a recepção, a fila que ela agenda. Quem tem
 * os dois acessos (hoje só o `TESTER`) escolhe a visão.
 */
export function ReturnsTab() {
  const { claims } = useSession()
  const isDoctor = claims !== null && PRONTUARIO_ROLES.includes(claims.role)
  const isReception = claims !== null && RETURN_RECEPTION_ROLES.includes(claims.role)
  const [chosen, setChosen] = useState<ReturnSide>("MEDICO")
  const side: ReturnSide = isDoctor && isReception ? chosen : isDoctor ? "MEDICO" : "RECEPCAO"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {isDoctor && isReception ? (
          <Field className="w-full sm:w-56">
            <FieldLabel htmlFor="retornos-visao">Ver como</FieldLabel>
            <NativeSelect
              id="retornos-visao"
              className="w-full"
              value={side}
              onChange={(event) => setChosen(event.target.value as ReturnSide)}
            >
              <NativeSelectOption value="MEDICO">Médico</NativeSelectOption>
              <NativeSelectOption value="RECEPCAO">Recepção</NativeSelectOption>
            </NativeSelect>
          </Field>
        ) : null}
        {side === "MEDICO" ? <ReturnRequestButton /> : null}
      </div>
      {/* `key`: busca, filtro e página não passam de uma visão para a outra. */}
      <ReturnList key={side} side={side} />
    </div>
  )
}
