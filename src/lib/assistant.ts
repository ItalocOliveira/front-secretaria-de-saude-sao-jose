/** Limites do assistente de ajuda — `.docs/att-backend/2026-12-17-assistente-de-ajuda.md`. */

/** A API recusa mensagem do usuário acima disso. */
export const ASSISTANT_MAX_LENGTH = 300

/** Só as últimas mensagens valem para a API; mandar mais é desperdício. */
export const ASSISTANT_HISTORY_LIMIT = 6

/** Aviso fixo junto da caixa de texto — obrigatório e sempre visível. */
export const ASSISTANT_PRIVACY_NOTICE =
  "Não digite nome, CPF, CNS, telefone, data de nascimento ou dados de pacientes. Este assistente só explica como usar o sistema."

/** Texto de apoio sobre o provedor externo (política de privacidade / "Sobre o assistente"). */
export const ASSISTANT_PROVIDER_NOTICE =
  "As perguntas digitadas são processadas por um provedor externo de IA para gerar a resposta. Elas não são gravadas pelo ICOS. Não informe dados pessoais."

/** Minúsculas e sem acento — a busca local no FAQ não deve depender de como a pessoa digita. */
export function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
}
