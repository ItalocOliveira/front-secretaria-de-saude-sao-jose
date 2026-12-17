import { Navigate, useLocation } from "react-router"

import { VACCINATION_DEFAULT_PATH } from "@/lib/vaccination-sections"

/** `/vacinacao` abre a primeira página do módulo, preservando o `state` (o sino abre a ficha da criança por ele). */
export function VaccinationIndexRedirect() {
  const { state } = useLocation()
  return <Navigate to={VACCINATION_DEFAULT_PATH} replace state={state} />
}
