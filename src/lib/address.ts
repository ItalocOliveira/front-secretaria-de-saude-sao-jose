/**
 * "Local do atendimento" da ficha do laboratório e do retorno — comunicado 2026-12-24-endereco-ficha-e-retorno-resposta.
 * Os dois módulos usam o mesmo `visit` e os mesmos limites.
 */
export type Location = "UNIDADE" | "DOMICILIO"

export type Visit = { street: string; number: string; district: string; city: string; reference: string | null }

export const VISIT_FIELDS = [
  ["street", "Rua", 130],
  ["number", "Número", 20],
  ["district", "Bairro", 80],
  ["city", "Cidade", 80],
  ["reference", "Ponto de referência", 150],
] as const

export type AddressValues = Record<(typeof VISIT_FIELDS)[number][0], string> & { location: Location }

export const addressValues = (location: Location = "UNIDADE", visit?: Visit | null): AddressValues => ({
  location,
  street: visit?.street ?? "",
  number: visit?.number ?? "",
  district: visit?.district ?? "",
  city: visit?.city ?? "",
  reference: visit?.reference ?? "",
})

/** `null` na unidade: um `visit` incompleto é recusado mesmo nela. */
export const toVisit = (values: AddressValues): Visit | null =>
  values.location === "DOMICILIO"
    ? {
        street: values.street.trim(),
        number: values.number.trim(),
        district: values.district.trim(),
        city: values.city.trim(),
        reference: values.reference.trim() || null,
      }
    : null

/** Em domicílio, tudo menos a referência é obrigatório. */
export const isVisitComplete = (values: AddressValues) =>
  values.location !== "DOMICILIO" ||
  [values.street, values.number, values.district, values.city].every((part) => part.trim() !== "")

export const formatVisit = (visit: Visit) =>
  [`${visit.street}, ${visit.number}`, visit.district, visit.city, visit.reference].filter(Boolean).join(" · ")
