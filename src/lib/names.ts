function capitalize(word: string) {
  return word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1).toLocaleLowerCase("pt-BR")
}

/**
 * Só a primeira palavra do nome completo, com a primeira letra maiúscula — os nomes
 * costumam vir em caixa alta do cadastro ("MARIA DA SILVA" → "Maria").
 * Nome composto com hífen mantém as duas partes ("ANA-CLARA SOUZA" → "Ana-Clara").
 * Nome vazio devolve `""`: quem exibe decide o que mostrar no lugar.
 */
export function firstName(fullName: string) {
  const first = fullName.trim().split(/\s+/)[0] ?? ""
  return first.split("-").map(capitalize).join("-")
}

/** Como a API grava nomes de pessoas: sem acento e sem cedilha (comunicado 2026-12-23). */
export const stripAccents = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")

const normalizeText = (value: string) => value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR")

/** Ignora maiúsculas e espaços repetidos; acento conta. Para o que não é nome de pessoa (ex.: município). */
export const sameText = (a: string, b: string) => normalizeText(a) === normalizeText(b)

/** Comparação de nomes de pessoas: como a API, ignora também acentos e cedilha. */
export const samePersonName = (a: string, b: string) => sameText(stripAccents(a), stripAccents(b))
