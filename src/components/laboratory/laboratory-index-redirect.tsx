import { Navigate } from "react-router"

import { LABORATORY_DEFAULT_PATH } from "@/lib/laboratory-sections"

/** `/laboratorio` abre a primeira página do módulo. */
export function LaboratoryIndexRedirect() {
  return <Navigate to={LABORATORY_DEFAULT_PATH} replace />
}
