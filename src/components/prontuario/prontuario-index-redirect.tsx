import { Navigate } from "react-router"

import { canUseProntuario } from "@/lib/permissions"
import { PRONTUARIO_BASE_PATH, PRONTUARIO_DEFAULT_PATH } from "@/lib/prontuario-sections"
import { useSession } from "@/hooks/use-session"

/** `/prontuario` sem página: o médico vai para Exames; a recepção, que só tem os retornos, para Retornos. */
export function ProntuarioIndexRedirect() {
  const { claims } = useSession()
  const doctor = claims !== null && canUseProntuario(claims.role)
  return <Navigate to={doctor ? PRONTUARIO_DEFAULT_PATH : `${PRONTUARIO_BASE_PATH}/retornos`} replace />
}
