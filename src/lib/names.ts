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

const normalizeName = (value: string) => value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR")

/** Comparação da ficha do paciente: ignora maiúsculas e espaços repetidos; acento conta. */
export const samePatientName = (a: string, b: string) => normalizeName(a) === normalizeName(b)
