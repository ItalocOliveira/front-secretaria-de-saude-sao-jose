/**
 * Gera `db.seed.json` — o seed completo da API mockada (usuários de todos os cargos, APACs em todos
 * os status/prioridades/municípios, almoxarifado com histórico de movimentações e ofícios/protocolos).
 *
 *   pnpm api:seed            # regrava db.seed.json
 *   pnpm api:mock --reset    # recria db.json a partir dele
 *
 * Determinístico (PRNG com semente fixa) e relativo a "hoje": rode de novo para o mês atual voltar a ter
 * dados no dashboard/relatório. Usuários e credenciais já existentes são preservados; os dados dos
 * outros domínios são regerados do zero. Catálogos (ACS/procedimentos) vêm do próprio `server.mjs`.
 * Só desenvolvimento: CPFs/CNS são fictícios e as senhas estão em texto puro no seed.
 */
import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))
const SEED_FILE = join(HERE, "db.seed.json")
const server = readFileSync(join(HERE, "server.mjs"), "utf8")

const listFrom = (name) => {
  const match = server.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\n\\]`))
  if (!match) throw new Error(`Lista ${name} não encontrada em server.mjs`)
  return [...match[1].matchAll(/"([A-Z0-9_]+)"/g)].map((m) => m[1])
}
const PROCEDURES = listFrom("PROCEDURES")
const ACS = listFrom("ACS_LIST")

// --- PRNG determinístico --------------------------------------------------
let state = 20261216
const rand = () => {
  state = (state * 1664525 + 1013904223) >>> 0
  return state / 2 ** 32
}
const int = (min, max) => min + Math.floor(rand() * (max - min + 1))
const pick = (list) => list[int(0, list.length - 1)]
const chance = (p) => rand() < p
const uuid = () => {
  const hex = Array.from({ length: 32 }, () => int(0, 15).toString(16))
  hex[12] = "4"
  hex[16] = "89ab"[int(0, 3)]
  const s = hex.join("")
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`
}

const sha = (value) => createHash("sha256").update(String(value)).digest("hex")
const enc = (value) => `enc:${Buffer.from(String(value)).toString("base64url")}`

const NOW = Date.now()
const DAY = 86_400_000
const BRT = 3 * 3_600_000
/** Instante `daysAgo` dias atrás, em horário comercial da Paraíba (UTC−3). */
const when = (daysAgo, hour = int(8, 17), minute = int(0, 59)) => {
  const base = new Date(NOW - daysAgo * DAY - BRT)
  base.setUTCHours(hour, minute, int(0, 59), 0)
  const t = base.getTime() + BRT
  return new Date(Math.min(t, NOW - 60_000)).toISOString()
}

// --- Documentos pessoais fictícios ----------------------------------------
const cpfDigit = (digits) => {
  const sum = digits.reduce((acc, d, i) => acc + d * (digits.length + 1 - i), 0)
  const rest = (sum * 10) % 11
  return rest === 10 ? 0 : rest
}
const fakeCpf = () => {
  const base = Array.from({ length: 9 }, () => int(0, 9))
  if (base.every((d) => d === base[0])) base[8] = (base[8] + 1) % 10
  base.push(cpfDigit(base))
  base.push(cpfDigit(base))
  return base.join("")
}
const fakeCns = () => String(int(1, 2)) + Array.from({ length: 14 }, () => int(0, 9)).join("")

// --- Usuários --------------------------------------------------------------
const seed = JSON.parse(readFileSync(SEED_FILE, "utf8"))
const users = seed.users.slice(0, 6)
const credentials = seed._credentials.slice(0, 6)

const EXTRA_USERS = [
  ["Fernanda Lacerda", "SETOR_ADMINISTRATIVO", "77777777777", "setoradm123"],
  ["Dr. Henrique Medeiros", "MEDICO", "88888888888", "medico123"],
  ["Dra. Patrícia Gouveia", "MEDICO", "99999999999", "medica123"],
  ["Juliana Cavalcanti", "ENFERMEIRO", "10101010101", "enfermeiro123"],
  ["Dr. Rodrigo Pontes", "DENTISTA", "12121212121", "dentista123"],
  ["Marcela Barbosa", "RECEPCIONISTA", "13131313131", "recepcao123"],
  ["Tiago Albuquerque", "REGULADOR", "14141414141", "regulador123"],
  ["Sônia Xavier", "COORDENADOR", "15151515151", "coordenador123"],
]
for (const [name, role, cpf, password] of EXTRA_USERS) {
  const id = uuid()
  const created = when(int(60, 120), 9, 0)
  users.push({ id, name, cpf_hash: sha(cpf), role, created_at: created, updated_at: created })
  credentials.push({ user_id: id, cpf, password, password_hash: sha(password) })
}
const operational = users.filter((u) => !["RECEPCIONISTA"].includes(u.role))

// --- APACs -----------------------------------------------------------------
const NAMES = [
  "Maria das Graças Pereira", "José Ailton Ferreira", "Francisca Lúcia Andrade", "Antônio Carlos Medeiros",
  "Joana D'Arc Batista", "Severino Ramos Neto", "Rita de Cássia Lima", "Manoel Francisco Dias",
  "Terezinha de Jesus Barros", "Pedro Henrique Souto", "Gabriela Santos Rocha", "Luiz Gonzaga Cunha",
  "Ivanilda Moreira", "Cícero Romão Tavares", "Edna Maria Lopes", "Valdemar Pinto", "Aparecida Cordeiro",
  "Raimundo Nonato Silva", "Josefa Marques", "Cláudio Roberto Freitas", "Adriana Vasconcelos",
  "Damião Gomes", "Lourdes Albuquerque", "Marcos Vinícius Bezerra", "Neuza Carvalho", "Expedito Sales",
  "Cleide Mendonça", "Geraldo Magela", "Rosângela Pires", "Wellington Araújo", "Helena Brito",
  "Osvaldo Teixeira", "Socorro Guedes", "Paulo Sérgio Leite", "Eliane Duarte", "Nilton Cesar Barreto",
  "Alzira Monteiro", "Flávio Henrique Nunes", "Conceição Rangel", "Jonas Medeiros", "Ana Beatriz Coutinho",
  "Hélio Bandeira", "Marta Lúcia Peixoto", "Reginaldo Falcão", "Eunice Amorim", "Délio Cavalcante",
  "Poliana Soares", "Genivaldo Torres", "Carla Regina Matos", "Abdias Nascimento",
]
const MUNICIPALITIES = [
  ["São José dos Ramos", 0.5], ["Sapé", 0.12], ["Caldas Brandão", 0.1], ["Mari", 0.08], ["Pilar", 0.06],
  ["Juarez Távora", 0.04], [null, 0.1],
]
const pickMunicipality = () => {
  let r = rand()
  for (const [name, weight] of MUNICIPALITIES) {
    if ((r -= weight) <= 0) return name
  }
  return "São José dos Ramos"
}
const NOTES = [
  "Paciente com dificuldade de locomoção; solicitar transporte.",
  "Retorno após cirurgia; trazer exames anteriores.",
  "Documentação pendente de assinatura do responsável.",
  "Encaminhado pela UBS com laudo médico anexo.",
  "Prioridade clínica confirmada pela regulação.",
]
const STATUS_WEIGHTS = [
  ["PENDENTE", 0.2], ["INSERIDO", 0.14], ["EM_ANALISE", 0.14], ["APROVADO", 0.16],
  ["ENTREGUE", 0.16], ["NEGADO", 0.1], ["CANCELADO", 0.1],
]
const pickStatus = () => {
  let r = rand()
  for (const [name, weight] of STATUS_WEIGHTS) {
    if ((r -= weight) <= 0) return name
  }
  return "PENDENTE"
}

const apacs = []
const APAC_COUNT = 72
for (let i = 0; i < APAC_COUNT; i++) {
  // 40% no mês atual (dashboard/relatório), o resto espalhado pelos ~3 meses anteriores.
  const dayOfMonth = new Date(NOW - BRT).getUTCDate()
  const daysAgo = i < 30 ? int(0, Math.max(dayOfMonth - 1, 1)) : int(dayOfMonth, 100)
  const created = when(daysAgo)
  let status = pickStatus()
  // Pedidos muito recentes ainda estão no começo da fila.
  if (daysAgo <= 2 && !["PENDENTE", "INSERIDO"].includes(status)) status = chance(0.5) ? "PENDENTE" : "INSERIDO"
  // Pedidos muito antigos já foram resolvidos.
  if (daysAgo > 60 && PENDING_LIKE(status)) status = pick(["ENTREGUE", "APROVADO", "NEGADO", "CANCELADO", "ENTREGUE"])
  const updatedDaysAgo = status === "PENDENTE" ? daysAgo : Math.max(daysAgo - int(0, 10), 0)
  const hasCns = chance(0.75)
  const hasCpf = !hasCns || chance(0.6)
  const apac = {
    id: uuid(),
    name: NAMES[i % NAMES.length] + (i >= NAMES.length ? ` ${["Jr.", "Filho", "Neto"][i % 3]}` : ""),
    birth_date: `${int(1935, 2020)}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}T00:00:00.000Z`,
    ...(hasCns ? { cns: enc(fakeCns()) } : {}),
    cpf: hasCpf ? enc(fakeCpf()) : null,
    status,
    municipality: pickMunicipality(),
    ...(chance(0.25) ? { note: pick(NOTES) } : {}),
    procedure: pick(PROCEDURES),
    priority: chance(0.35) ? "URGENTE" : "ELETIVO",
    acs: pick(ACS),
    has_pdf: false,
    created_at: created,
    updated_at: updatedDaysAgo === daysAgo ? created : when(updatedDaysAgo),
  }
  if (Date.parse(apac.updated_at) < Date.parse(apac.created_at)) apac.updated_at = apac.created_at
  apacs.push(apac)
}
function PENDING_LIKE(status) {
  return ["PENDENTE", "INSERIDO", "EM_ANALISE"].includes(status)
}
// Garante os casos de borda que as telas tratam: sem município, só CPF, só CNS, com observação e urgente na fila.
apacs[0] = { ...apacs[0], status: "PENDENTE", priority: "URGENTE", municipality: null }
apacs[1] = { ...apacs[1], status: "EM_ANALISE", priority: "URGENTE", note: NOTES[0] }
apacs.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))

// --- Almoxarifado ----------------------------------------------------------
const ITEMS = [
  ["Dipirona 500 mg (comprimido)", "MEDICAMENTO", 600, 200, "Analgésico e antitérmico."],
  ["Amoxicilina 500 mg (cápsula)", "MEDICAMENTO", 80, 150, "Antibiótico — abaixo do mínimo."],
  ["Paracetamol 750 mg (comprimido)", "MEDICAMENTO", 900, 300, null],
  ["Losartana 50 mg (comprimido)", "MEDICAMENTO", 1200, 400, "Anti-hipertensivo de uso contínuo."],
  ["Insulina NPH 100 UI/ml", "MEDICAMENTO", 24, 40, "Armazenar refrigerada."],
  ["Soro fisiológico 0,9% 500 ml", "INSUMO", 150, 60, null],
  ["Seringa descartável 10 ml", "INSUMO", 1000, 300, null],
  ["Agulha 25x7", "INSUMO", 500, 200, null],
  ["Luva de procedimento (caixa c/ 100)", "INSUMO", 12, 20, "Tamanho M — abaixo do mínimo."],
  ["Gaze estéril (pacote c/ 10)", "INSUMO", 300, 100, null],
  ["Anestésico lidocaína 2% (tubete)", "ODONTOLOGICO", 70, 50, null],
  ["Resina composta A2", "ODONTOLOGICO", 9, 10, "Abaixo do mínimo."],
  ["Fio dental de uso clínico", "ODONTOLOGICO", 120, 30, null],
  ["Tubo de coleta a vácuo (roxo)", "LABORATORIAL", 400, 150, null],
  ["Tira reagente de glicemia (caixa c/ 50)", "LABORATORIAL", 35, 20, null],
  ["Papel A4 (resma)", "EXPEDIENTE", 40, 20, null],
  ["Caneta esferográfica azul", "EXPEDIENTE", 6, 30, "Reposição solicitada — abaixo do mínimo."],
  ["Toner para impressora", "EXPEDIENTE", 5, 2, null],
  ["Café (pacote 500 g)", "CONSUMO_GERAL", 18, 8, null],
  ["Copo descartável 200 ml (pacote c/ 100)", "CONSUMO_GERAL", 25, 10, null],
  ["Água sanitária 2 L", "MATERIAL_DE_LIMPEZA", 30, 12, null],
  ["Desinfetante 5 L", "MATERIAL_DE_LIMPEZA", 14, 6, null],
  ["Termômetro digital", "EQUIPAMENTO", 8, 3, null],
  ["Aparelho de pressão digital", "EQUIPAMENTO", 5, 2, "Um deles está emprestado à UBS do Centro."],
  ["Nebulizador", "EQUIPAMENTO", 4, 1, null],
]
const DESTINATIONS = ["UBS Centro", "UBS Zona Rural", "Posto de Saúde do Sítio Novo", "Farmácia Básica", "Consultório Odontológico", "Sala de Vacina", "Ambulância", "Administração"]
const BOUGHT_FROM = ["Compra — Pregão Eletrônico", "Doação do Estado", "Reposição da Secretaria", "Fornecedor local"]

const itens = ITEMS.map(([name, type, finalAmount, minAmount, description], index) => {
  const id = uuid()
  const registrar = pick(operational)
  const createdDaysAgo = int(70, 110)
  // Constrói o histórico de trás para frente: estoque inicial + entradas/saídas que fecham em `finalAmount`.
  const moves = []
  let balance = 0
  const initial = Math.round(finalAmount * (1.4 + rand()) / 10) * 10 || finalAmount + 5
  moves.push({
    id: uuid(), itemId: id, userId: registrar.id, movementType: "ENTRADA", amount: initial, destination: "Estoque inicial",
    description: `${registrar.name} cadastrou o item ${name} no estoque com ${initial} unidades.`,
    dateTime: when(createdDaysAgo), has_image: false,
  })
  balance = initial
  const count = int(3, 9)
  const days = Array.from({ length: count }, () => int(1, createdDaysAgo - 1)).sort((a, b) => b - a)
  for (const d of days) {
    const user = pick(operational)
    if (chance(0.25)) {
      const amount = Math.max(1, Math.round(initial * (0.1 + rand() * 0.3)))
      balance += amount
      moves.push({
        id: uuid(), itemId: id, userId: user.id, movementType: "ENTRADA", amount, destination: pick(BOUGHT_FROM),
        description: `${user.name} registrou a adição de ${amount} unidades de ${name} ao estoque.`,
        dateTime: when(d), has_image: false,
      })
    } else if (balance > 1) {
      const amount = Math.max(1, Math.min(balance - 1, Math.round(initial * (0.05 + rand() * 0.2))))
      const destination = pick(DESTINATIONS)
      balance -= amount
      moves.push({
        id: uuid(), itemId: id, userId: user.id, movementType: "SAIDA", amount, destination,
        description: `${user.name} registrou a saída de ${amount} unidades de ${name} vindas de ${destination} ao estoque.`,
        dateTime: when(d), has_image: false,
      })
    }
  }
  // Fecha o saldo no valor desejado com uma última movimentação, para estoque e histórico baterem.
  const diff = finalAmount - balance
  if (diff !== 0) {
    const user = pick(operational)
    const type_ = diff > 0 ? "ENTRADA" : "SAIDA"
    const destination = diff > 0 ? pick(BOUGHT_FROM) : pick(DESTINATIONS)
    moves.push({
      id: uuid(), itemId: id, userId: user.id, movementType: type_, amount: Math.abs(diff), destination,
      description:
        type_ === "ENTRADA"
          ? `${user.name} registrou a adição de ${diff} unidades de ${name} ao estoque.`
          : `${user.name} registrou a saída de ${-diff} unidades de ${name} vindas de ${destination} ao estoque.`,
      dateTime: when(int(0, 3)), has_image: false,
    })
  }
  moves.sort((a, b) => Date.parse(b.dateTime) - Date.parse(a.dateTime)) // mais recente primeiro
  return {
    id,
    name,
    status: name.startsWith("Aparelho de pressão") ? "EMPRESTADO" : "DISPONIVEL",
    amount: finalAmount,
    min_amount: minAmount,
    has_image: false,
    type,
    ...(description ? { description } : {}),
    movements: moves,
  }
})

// --- Documentos / protocolos ----------------------------------------------
const TYPE_LABEL = {
  MEMORANDO: "MEMORANDO", OFICIO: "OFÍCIO", OFICIO_CIRCULAR: "OFÍCIO CIRCULAR",
  COMUNICACAO_INTERNA: "COMUNICAÇÃO INTERNA", REQUERIMENTO: "REQUERIMENTO", DESPACHO: "DESPACHO",
  PORTARIA: "PORTARIA", RELATORIO: "RELATÓRIO", SOLICITACAO: "SOLICITAÇÃO", NOTIFICACAO: "NOTIFICAÇÃO",
}
const DEST = ["COMPRAS", "EDUCACAO", "FINANCAS", "RH", "CAMARA_DOS_VEREADORES", "PROMOTORIA", "OUTRO"]
const OTHER_DEST = ["Secretaria de Obras", "Defensoria Pública", "Conselho Municipal de Saúde", "Hospital Regional"]
const OTHER_TYPES = ["ATA DE REUNIÃO", "TERMO DE REFERÊNCIA", "DECLARAÇÃO"]
const DOC_NOTES = [
  "Solicitação de reposição de medicamentos da farmácia básica.",
  "Requisição de manutenção do ar-condicionado da UBS Centro.",
  "Pedido de cessão de servidor para campanha de vacinação.",
  "Encaminha relatório mensal de atendimentos.",
  "Solicita abertura de processo de compra de material odontológico.",
]
const DOC_STATUS_WEIGHTS = [["SOLICITADO", 0.4], ["ATENDIDO", 0.3], ["FINALIZADO", 0.2], ["NEGADO", 0.1]]
const pickDocStatus = () => {
  let r = rand()
  for (const [name, weight] of DOC_STATUS_WEIGHTS) {
    if ((r -= weight) <= 0) return name
  }
  return "SOLICITADO"
}

const documents = []
const counters = new Map() // tipo (OUTRO compartilha) + ano → último número
const typesPool = [...Object.keys(TYPE_LABEL), "OUTRO"]
const rawDocs = Array.from({ length: 30 }, () => int(0, 150)).sort((a, b) => b - a) // mais antigos primeiro
for (const daysAgo of rawDocs) {
  const createdAt = when(daysAgo)
  const local = new Date(Date.parse(createdAt) - BRT)
  const year = local.getUTCFullYear()
  const month = String(local.getUTCMonth() + 1).padStart(2, "0")
  const type = pick(typesPool)
  const key = `${type}:${year}`
  const number = (counters.get(key) ?? 0) + 1
  counters.set(key, number)
  const destination = pick(DEST)
  const otherType = type === "OUTRO" ? pick(OTHER_TYPES) : null
  const label = type === "OUTRO" ? otherType : TYPE_LABEL[type]
  documents.push({
    id: uuid(),
    protocol_number: `${month}${year}${String(number).padStart(5, "0")}`,
    type,
    ...(otherType ? { other_type: otherType } : {}),
    document_number: number,
    document_year: year,
    ...(chance(0.7) ? { note: pick(DOC_NOTES) } : {}),
    destination,
    ...(destination === "OUTRO" ? { other_destination: pick(OTHER_DEST) } : {}),
    status: daysAgo < 3 ? "SOLICITADO" : pickDocStatus(),
    createdAt,
    updatedAt: createdAt,
    identification: `${label} Nº ${number}`,
  })
}
documents.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))

// --- Grava -----------------------------------------------------------------
const out = { users, apacs, itens, documents, _credentials: credentials }
writeFileSync(SEED_FILE, `${JSON.stringify(out, null, 2)}\n`)
console.log(
  `db.seed.json: ${users.length} usuários, ${apacs.length} APACs, ${itens.length} itens ` +
    `(${itens.reduce((n, i) => n + i.movements.length, 0)} movimentações), ${documents.length} documentos`
)
