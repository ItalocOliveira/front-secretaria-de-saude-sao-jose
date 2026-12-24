import type { ReturnAction, ReturnStatus } from "@/api/returns"
import type { Location } from "@/lib/address"
import { LAB_LOCATION_LABEL } from "@/lib/laboratory"

/** Limites do contrato `2026-12-22-prontuario-retornos`. */
export const RETURN_MAX_REASON = 1000
export const RETURN_MAX_UNIT = 120
export const RETURN_MAX_NOTES = 500

export const RETURN_STATUS_LABEL: Record<ReturnStatus, string> = {
  AGUARDANDO_CONTATO: "Aguardando contato",
  AGENDADO: "Agendado",
  REALIZADO: "Realizado",
  AUSENTE: "Ausente",
  CANCELADO: "Cancelado",
}

export const RETURN_STATUS_BADGE = {
  AGUARDANDO_CONTATO: "warning",
  AGENDADO: "info",
  REALIZADO: "success",
  AUSENTE: "destructive",
  CANCELADO: "outline",
} as const satisfies Record<ReturnStatus, string>

export const RETURN_ACTION_LABEL: Record<ReturnAction, string> = {
  SOLICITADO: "Retorno pedido",
  AGENDADO: "Agendado",
  REAGENDADO: "Reagendado",
  COMPARECEU: "Compareceu",
  FALTOU: "Faltou",
  CANCELADO: "Cancelado",
  LOCAL_ALTERADO: "Local alterado",
}

/** Onde será o retorno: o nome da unidade ou o domicílio. */
export const returnPlace = (item: { location: Location; unit: string | null }) =>
  item.location === "DOMICILIO" ? LAB_LOCATION_LABEL.DOMICILIO : (item.unit ?? "—")

export const formatReturnDay = (day: string) => day.split("-").reverse().join("/")

export function suggestedPeriod(item: { suggestedFrom: string; suggestedTo: string | null }) {
  const from = formatReturnDay(item.suggestedFrom)
  return item.suggestedTo === null ? from : `${from} a ${formatReturnDay(item.suggestedTo)}`
}

/** `location.state` do sino: abre Retornos na visão da recepção e, com `target`, o retorno. O nome não vai para a URL. */
export type ReturnsLocationState = { view: "RECEPCAO"; target?: { id: string; name: string } }
