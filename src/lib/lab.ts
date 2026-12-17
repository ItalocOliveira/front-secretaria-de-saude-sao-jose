export const date = (value: string) =>
  new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })
export const places = { UNIDADE: "Laboratório", DOMICILIO: "Domicílio" }
