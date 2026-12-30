/**
 * API mockada da Secretária de Saúde de São José dos Ramos.
 *
 * O json-server cuida da persistência em db.json e de PATCH/PUT/DELETE por id. Este
 * arquivo coloca na frente dele o que o json-server não sabe fazer: JWT, controle de
 * acesso por role, as listagens paginadas (`{ data, pagination }`, ver
 * `.docs/temp/MUDANCAS_CONTRATO_SEGURANCA.md`) e as validações documentadas em
 * `.docs/api-backend.md`.
 *
 * IMPORTANTE: só para desenvolvimento. O "hash" e a "criptografia" aqui são
 * fachadas reversíveis e o segredo do JWT está no código.
 */
import { createAssistant } from "./assistant.mjs"
import { createVaccination } from "./vaccination.mjs"
import { copyFileSync, createReadStream, existsSync, mkdirSync, rmSync } from "node:fs"
import { readFile, writeFile } from "node:fs/promises"
import { createServer } from "node:http"
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"

import { Low } from "lowdb"
import { JSONFile } from "lowdb/node"

// O json-server 1.x é CLI-first: não declara `main` nem `exports`, então o app
// interno é importado direto de `lib/`. Por isso a versão está pinada (sem `^`)
// no package.json — um bump de beta pode mover esse caminho.
import { createApp } from "json-server/lib/app.js"

const HERE = dirname(fileURLToPath(import.meta.url))
const SEED_FILE = join(HERE, "db.seed.json")
const DB_FILE = join(HERE, "db.json")
const UPLOADS_DIR = join(HERE, "uploads")

const JWT_SECRET = "mock-secret-nao-usar-em-producao"
const TOKEN_TTL_SECONDS = 60 * 60 // 1 hora, como na API real
const UPLOAD_TTL_MS = 15 * 60 * 1000 // validade da presigned URL de upload, como na API real
const DOWNLOAD_TTL_MS = 60 * 60 * 1000 // validade da presigned URL de download (ofícios e itens), como na API real
// O `pdf_url` das APACs vale só 5 min (comunicado 2026-11-16-lgpd-users-e-pdf-apacs).
const APAC_PDF_DOWNLOAD_TTL_MS = 5 * 60 * 1000

const ROLES = [
  "DEV",
  "SECRETARIO",
  "DIRETOR",
  "RECEPCIONISTA",
  "REGULADOR",
  "COORDENADOR",
  "SETOR_ADMINISTRATIVO",
  "MEDICO",
  "ENFERMEIRO",
  "DENTISTA",
]
// Espelha `APAC_PROCEDURE` em `src/lib/apac.ts` — chave do enum Prisma
// (SCREAMING_SNAKE_CASE, sem acento), não o texto formatado. Mantenha as duas
// listas em sincronia.
const PROCEDURES = [
  "CONSULTA_EM_ALERGIA_E_IMUNOLOGIA_PEDIATRIA",
  "CONSULTA_EM_ODONTOLOGIA_CIRURGIA_BUCO_MAXILO_FACIAL",
  "CONSULTA_EM_CIRURGIA_DE_CABECA_E_PESCOCO",
  "OCI_AVALIACAO_CARDIOLOGICA",
  "CONSULTA_EM_CARDIOLOGIA",
  "CONSULTA_EM_DERMATOLOGIA",
  "CONSULTA_EM_ENDOCRINOLOGIA_E_METABOLOGIA",
  "CONSULTA_EM_GASTROENTEROLOGIA_GERAL",
  "CONSULTA_EM_GINECOLOGIA",
  "CONSULTA_EM_HEMATOLOGIA",
  "CONSULTA_EM_HEPATOLOGIA",
  "CONSULTA_EM_INFECTOLOGIA",
  "CONSULTA_EM_MASTOLOGIA_GERAL",
  "CONSULTA_EM_MASTOLOGIA_CIRURGIA",
  "CONSULTA_EM_NEFROLOGIA_PRE_DIALITICO",
  "CONSULTA_EM_NEUROCIRURGIA",
  "CONSULTA_EM_NEUROLOGIA_CLINICA",
  "CONSULTA_EM_PRE_NATAL_DE_ALTO_RISCO",
  "OCI_AVALIACAO_INICIAL_EM_OFTALMOLOGIA_A_PARTIR_DE_9_ANOS",
  "CONSULTA_EM_OFTALMOLOGIA",
  "CONSULTA_EM_ONCOLOGIA_CLINICA",
  "OCI_AVALIACAO_DIAGNOSTICA_EM_ORTOPEDIA_COM_RECURSOS_RADIOLOGIA",
  "CONSULTA_EM_ORTOPEDIA_GERAL",
  "CONSULTA_EM_OTORRINOLARINGOLOGIA",
  "OCI_AVALIACAO_INICIAL_DIAGNOSTICA_DE_DEFICIT_AUDITIVO",
  "OCI_AVALIACAO_DIAGNOSTICA_DE_NASOFARINGE_E_DE_OROFARINGE",
  "CONSULTA_EM_CIRURGIA_PLASTICA",
  "CONSULTA_EM_PNEUMOLOGIA",
  "CONSULTA_EM_PROCTOLOGIA",
  "CONSULTA_EM_PSIQUIATRIA",
  "CONSULTA_EM_REUMATOLOGIA",
  "CONSULTA_EM_UROLOGIA",
  "CONSULTA_EM_PEDIATRIA",
  "CONSULTA_EM_CARDIOLOGIA_PEDIATRIA",
  "CONSULTA_EM_DERMATOLOGIA_PEDIATRIA",
  "CONSULTA_EM_ENDOCRINOLOGIA_E_METABOLOGIA_PEDIATRIA",
  "CONSULTA_EM_GASTROENTEROLOGIA_PEDIATRIA",
  "CONSULTA_EM_GINECOLOGIA_PEDIATRIA",
  "CONSULTA_EM_HEMATOLOGIA_PEDIATRIA",
  "CONSULTA_EM_HEPATOLOGIA_PEDIATRIA",
  "CONSULTA_EM_NEFROLOGIA_PEDIATRIA",
  "CONSULTA_EM_NEUROCIRURGIA_PEDIATRIA",
  "CONSULTA_EM_NEUROLOGIA_PEDIATRIA",
  "OCI_AVALIACAO_INICIAL_EM_OFTALMOLOGIA_0_A_8_ANOS",
  "CONSULTA_EM_OFTALMOLOGIA_PEDIATRIA",
  "CONSULTA_EM_ORTOPEDIA_GERAL_PEDIATRIA",
  "CONSULTA_EM_OTORRINOLARINGOLOGIA_PEDIATRIA",
  "CONSULTA_EM_PNEUMOLOGIA_PEDIATRIA",
  "CONSULTA_EM_PSIQUIATRIA_PEDIATRIA",
  "CONSULTA_EM_CARDIOLOGIA_CARDIOPATIA_CONGENITA",
  "CONSULTA_EM_CIRURGIA_PEDIATRICA",
  "EXAMES_OFTALMOLOGICOS_EM_GERAL",
  "RAIO_X",
  "ULTRASSONOGRAFIA_GERAL",
  "ELETROCARDIOGRAMA",
  "MAMOGRAFIA",
  "ENDOSCOPIA_DIGESTIVA",
  "COLONOSCOPIA",
  "ESPIROMETRIA",
  "AUDIOMETRIA",
  "ELETRONEUROMIOGRAFIA",
  "FUNDOSCOPIA",
  "CAMPIMETRIA",
  "ECOCARDIOGRAMA",
  "TESTE_ERGOMETRICO",
  "HOLTER_24_HORAS",
  "MAPA_24_HORAS",
  "TOMOGRAFIA",
  "RESSONANCIA_MAGNETICA",
  "DENSITOMETRIA_OSSEA",
  "EXAMES_LABORATORIAIS",
  "EXAMES_DE_SANGUE",
  "CONSULTA_EM_ALERGIA_E_IMUNOLOGIA",
  "CONSULTA_EM_ANGIOLOGIA",
  "CONSULTA_EM_CARDIOLOGIA_ARRITMIAS",
  "CONSULTA_EM_CARDIOLOGIA_CIRURGIA_CARDIACA_PRE_OPERATORIO",
  "CONSULTA_EM_CARDIOLOGIA_GESTACAO_DE_ALTO_RISCO",
  "CONSULTA_EM_CARDIOLOGIA_INSUFICIENCIA_CARDIACA",
  "CONSULTA_EM_CARDIOLOGIA_PEDIATRIA_ARRITMIA",
  "CONSULTA_EM_CARDIOLOGIA_RISCO_CIRURGICO",
  "CONSULTA_EM_CARDIOLOGIA_TRANSPLANTE_CARDIACO",
  "CONSULTA_EM_CIRURGIA_CARDIACA",
  "CONSULTA_EM_CIRURGIA_DE_CABECA_E_PESCOCO_ONCOLOGIA",
  "CONSULTA_EM_CIRURGIA_DO_APARELHO_DIGESTIVO",
  "CONSULTA_EM_CIRURGIA_DO_APARELHO_DIGESTIVO_ONCOLOGIA",
  "CONSULTA_EM_CIRURGIA_ENDOSCOPICA_CPRE",
  "CONSULTA_EM_CIRURGIA_GERAL",
  "CONSULTA_EM_CIRURGIA_GERAL_APARELHO_DIGESTIVO_RETORNO",
  "CONSULTA_EM_CIRURGIA_GERAL_BARIATRICA",
  "CONSULTA_EM_CIRURGIA_GERAL_ONCOLOGIA",
  "CONSULTA_EM_CIRURGIA_OTORRINOLARINGOLOGIA_PEDIATRIA",
  "CONSULTA_EM_CIRURGIA_PLASTICA_ONCOLOGIA",
  "CONSULTA_EM_CIRURGIA_PLASTICA_PEDIATRIA",
  "CONSULTA_EM_CIRURGIA_PLASTICA_TUMOR_DE_PELE",
  "CONSULTA_EM_CIRURGIA_TORACICA",
  "CONSULTA_EM_CIRURGIA_TORACICA_ONCOLOGIA",
  "CONSULTA_EM_CIRURGIA_VASCULAR",
  "CONSULTA_EM_DERMATOLOGIA_ONCOLOGIA",
  "CONSULTA_EM_ESTOMATOLOGIA",
  "CONSULTA_EM_FISIOTERAPIA",
  "CONSULTA_EM_GERIATRIA",
  "CONSULTA_EM_GINECOLOGIA_CLIMATERIO",
  "CONSULTA_EM_GINECOLOGIA_DIU",
  "CONSULTA_EM_GINECOLOGIA_ENDOMETRIOSE",
  "CONSULTA_EM_GINECOLOGIA_ONCOLOGIA",
  "CONSULTA_EM_HEMATOLOGIA_ONCOLOGIA",
  "CONSULTA_EM_IMUNOLOGIA",
  "CONSULTA_EM_IODOTERAPIA",
  "CONSULTA_EM_MASTOLOGIA_ONCOLOGIA",
  "CONSULTA_EM_NEFROLOGIA",
  "CONSULTA_EM_NEUROCIRURGIA_ONCOLOGIA",
  "CONSULTA_EM_NUTRICAO",
  "CONSULTA_EM_OBSTETRICIA_PRE_NATAL_DE_BAIXO_RISCO",
  "CONSULTA_EM_ODONTOLOGIA_DOR_ORO_FACIAL",
  "CONSULTA_EM_OFTALMOLOGIA_GLAUCOMA",
  "CONSULTA_EM_OFTALMOLOGIA_TESTE_DO_OLHINHO",
  "CONSULTA_EM_ONCOLOGIA_ABDOMINAL",
  "CONSULTA_EM_ONCOLOGIA_CIRURGIA_PEDIATRICA",
  "CONSULTA_EM_ONCOLOGIA_CLINICA_E_RADIOTERAPIA",
  "CONSULTA_EM_ONCOLOGIA_CLINICA_PEDIATRIA",
  "CONSULTA_EM_ONCOLOGIA_CLINICA_PEDIATRIA_TRIAGEM",
  "CONSULTA_EM_ONCOLOGIA_CLINICA_TRIAGEM",
  "CONSULTA_EM_ORTOPEDIA_COLUNA",
  "CONSULTA_EM_ORTOPEDIA_JOELHO",
  "CONSULTA_EM_ORTOPEDIA_MAO",
  "CONSULTA_EM_ORTOPEDIA_OMBRO",
  "CONSULTA_EM_ORTOPEDIA_ONCOLOGIA",
  "CONSULTA_EM_ORTOPEDIA_PE_E_TORNOZELO",
  "CONSULTA_EM_ORTOPEDIA_QUADRIL",
  "CONSULTA_EM_PEQUENAS_CIRURGIAS",
  "CONSULTA_EM_PROCTOLOGIA_ONCOLOGIA",
  "CONSULTA_EM_PROCTOLOGIA_ONCOLOGIA_RETORNO",
  "CONSULTA_EM_PSICOLOGIA",
  "CONSULTA_EM_TRAUMATO_ORTOPEDIA_QUADRIL_E_FEMUR_II",
  "CONSULTA_EM_UROLOGIA_ONCOLOGIA",
  "CONSULTA_PARA_DIAGNOSTICO_REAVALIACAO_DE_GLAUCOMA_ANUAL",
  "CONSULTA_PARA_DIAGNOSTICO_REAVALIACAO_DE_GLAUCOMA_INCLUSAO",
  "CONSULTA_PRE_COLONOSCOPIA",
  "AVALIACAO_EM_CIRURGIA_OFTALMOLOGICA",
  "ANGIOTOMOGRAFIA_DE_CORONARIA",
  "BERA",
  "BIOPSIA_PERCUTANEA_ORIENTADA_POR_EXAME_DE_IMAGEM",
  "BRONCOSCOPIA",
  "CATETERISMO",
  "CIRURGIA_DE_ALTA_FREQUENCIA_NO_TRATO_GENITAL_INFERIOR",
  "CISTOSCOPIA",
  "COLANGIOPANCREATOGRAFIA_RETROGRADA_ENDOSCOPICA",
  "COLPOSCOPIA",
  "CONFECCAO_DE_FISTULA_ARTERIOVENOSA_PARA_HEMODIALISE",
  "ECOCARDIOGRAFIA_TRANSESOFAGICA",
  "ECOCARDIOGRAMA_PEDIATRIA",
  "ELASTOGRAFIA_ULTRASSONICA_HEPATICA",
  "ELETROENCEFALOGRAFIA",
  "ESTUDO_URODINAMICO",
  "EXERESE_DA_ZONA_DE_TRANSFORMACAO_DO_COLO_UTERINO",
  "FACOEMULSIFICACAO_COM_IMPLANTE_DE_LIO_DOBRAVEL_OD",
  "FACOEMULSIFICACAO_COM_IMPLANTE_DE_LIO_DOBRAVEL_OE",
  "FLEBOGRAFIA_DE_CAVA_INFERIOR_E_OU_SUPERIOR",
  "HISTEROSCOPIA_DIAGNOSTICA",
  "LITOTRIPSIA_EXTRACORPOREA",
  "MAMOGRAFIA_BILATERAL_PARA_RASTREAMENTO",
  "MAMOGRAFIA_UNILATERAL",
  "PAQUIMETRIA_ULTRASSONICA",
  "PET_CT",
  "PUNCAO_ASPIRATIVA_DE_MAMA_POR_AGULHA_FINA",
  "PUNCAO_DE_MAMA_POR_AGULHA_GROSSA",
  "REMOCAO_DE_OLEO_DE_SILICONE_OD",
  "REMOCAO_DE_OLEO_DE_SILICONE_OE",
  "RESSONANCIA_MAGNETICA_DE_CORACAO_OU_AORTA_COM_CINE_RM",
  "RETINOGRAFIA_FLUORESCENTE_BINOCULAR",
  "RETINOPEXIA_COM_INTROFLEXAO_ESCLERAL_OD",
  "RETINOPEXIA_COM_INTROFLEXAO_ESCLERAL_OE",
  "RETOSSIGMOIDOSCOPIA",
  "TESTE_DA_LINGUINHA",
  "TESTE_DA_ORELHINHA",
  "TOMOGRAFIA_DE_COERENCIA_OPTICA",
  "TRATAMENTO_ESCLEROSANTE_DE_LESOES_NAO_HEMORRAGICAS_DIGESTIVAS",
  "TRATAMENTO_ESCLEROSANTE_DE_VARIZES_DOS_MEMBROS_INFERIORES",
  "ULTRASSONOGRAFIA_DE_GLOBO_OCULAR_OU_DE_ORBITA",
  "ULTRASSONOGRAFIA_DE_MAMAS",
  "ULTRASSONOGRAFIA_OBSTETRICA_MORFOLOGICA_COM_DOPPLER",
  "URETROCISTOGRAFIA",
  "UROGRAFIA_EXCRETORA",
  "VIDEOLARINGOSCOPIA",
  "VIDEONASOFIBROSCOPIA",
  "VITRECTOMIA_POSTERIOR_COM_PERFLUOCARBONO_E_ENDOLASER_OD",
  "VITRECTOMIA_POSTERIOR_COM_PERFLUOCARBONO_E_ENDOLASER_OE",
  "VITRECTOMIA_POSTERIOR_COM_PERFLUOCARBONO_SILICONE_ENDOLASER_OD",
  "VITRECTOMIA_POSTERIOR_COM_PERFLUOCARBONO_SILICONE_ENDOLASER_OE",
  "ANATOMOPATOLOGIA_E_CITOPATOLOGIA",
  "CIRURGIA_OFTALMOLOGICA",
  "EXAMES_HORMONAIS",
  "IODOTERAPIA",
  "MEDICINA_NUCLEAR",
  "METODOS_DIAGNOSTICOS_EM_ESPECIALIDADES",
  "OFERTAS_DE_CUIDADOS_INTEGRADOS",
  "PROCEDIMENTOS_ENDOVASCULARES",
  "PUNCAO_E_BIOPSIA",
  "RADIOLOGIA_INTERVENCIONISTA",
  "ULTRASSONOGRAFIA_DOPPLER",
]
const PRIORITIES = ["URGENTE", "ELETIVO"]
// Status que contam como "na fila" (relatório e notificações) — comunicado 2026-11-17-status-em-analise.
const PENDING_STATUSES = ["PENDENTE", "INSERIDO", "EM_ANALISE"]
// Espelha `ITEM_TYPE`/`MOVEMENT_TYPE` em `src/lib/itens.ts`.
const ITEM_TYPES = [
  "MEDICAMENTO",
  "ODONTOLOGICO",
  "LABORATORIAL",
  "EXPEDIENTE",
  "INSUMO",
  "CONSUMO_GERAL",
  "MATERIAL_DE_LIMPEZA",
  "EQUIPAMENTO",
]
const MOVEMENT_TYPES = ["ENTRADA", "SAIDA"]
// Espelha `DOCUMENT_DESTINATION_LIST`/`DOCUMENT_STATUS_LIST` em `src/lib/document.ts`.
const DOCUMENT_DESTINATIONS = [
  "COMPRAS",
  "EDUCACAO",
  "FINANCAS",
  "RH",
  "CAMARA_DOS_VEREADORES",
  "PROMOTORIA",
  "OUTRO",
]
const DOCUMENT_STATUSES = ["ATENDIDO", "SOLICITADO", "NEGADO", "FINALIZADO"]
const MOCK_DATE = "2026-11-30T12:00:00.000Z"
const ACS_LIST = [
  "MARLON",
  "MARIA_JOSE_SILVA_RIBEIRO",
  "MARIA_JOSE_DE_ARAUJO",
  "MARIA_DE_LOURDES",
  "MANOEL_BATISTA",
  "LEYDIANE_ARAUJO",
  "KAIO_VICTOR",
  "JOAO_MANOEL",
  "ELANE_CRISTINA",
  "EDILEUZA_ALVES",
  "ANA_EMILIA",
  "DEYSE",
  "JOELMA_FERNANDES",
  "FLAVIO",
  "SUENIA",
  "MARIA_GIRLEIDE",
]

function toTitleCase(code) {
  return code
    .toLowerCase()
    .split("_")
    .map((word) =>
      ["de", "da", "do", "dos", "das", "e"].includes(word) ? word : word[0].toUpperCase() + word.slice(1)
    )
    .join(" ")
}

// Comunicado 2026-12-29-unidades-de-saude. Em memória: volta ao estado inicial quando o mock reinicia.
const HEALTH_UNITS = [
  { code: "PSF_I", name: "PSF I (Zona Urbana)" },
  { code: "PSF_II", name: "PSF II (Zona Rural)" },
  { code: "PSF_III", name: "PSF III" },
].map((unit) => ({ id: `unit-${unit.code}`, ...unit, active: true, created_at: MOCK_DATE, updated_at: MOCK_DATE }))

let healthAgents = ACS_LIST.map((code, index) => ({
  id: `health-agents-${code}`,
  code,
  name: toTitleCase(code),
  unit: HEALTH_UNITS[index % HEALTH_UNITS.length].code,
  active: true,
  created_at: MOCK_DATE,
  updated_at: MOCK_DATE,
}))

/** Roles com acesso a cada coleção, conforme `.docs/temp/PERMISSOES.md`. */
const ALL_ROLES = ROLES
// Cargos com acesso a todos os endpoints (comunicado 2026-12-01-novos-cargos: SETOR_ADMINISTRATIVO entra aqui).
const ALL_EXCEPT_RECEPCIONISTA = ["DEV", "DIRETOR", "SECRETARIO", "REGULADOR", "COORDENADOR", "SETOR_ADMINISTRATIVO"]
// MEDICO/ENFERMEIRO/DENTISTA: APACs (inclusive excluir), ofícios e almoxarifado — sem dashboard, notificações,
// relatório, usuários e auditoria. RECEPCIONISTA: só POST /documents, POST/GET/PATCH /apacs e relatório.
const OPERATIONAL_ROLES = [...ALL_EXCEPT_RECEPCIONISTA, "MEDICO", "ENFERMEIRO", "DENTISTA"]

const USER_DELETE_ROLES = ["DEV", "SECRETARIO"]
/** Cargos que contam como gestor do município — excluir o último dá `409`. */
const MANAGER_ROLES = ["SECRETARIO", "DIRETOR"]

/** Roles por coleção — a mais ampla entre as rotas dela. O recorte por método fica em `rolesFor`. */
const ACCESS = {
  users: ALL_EXCEPT_RECEPCIONISTA,
  apacs: ALL_ROLES,
  itens: OPERATIONAL_ROLES,
  documents: ALL_ROLES,
  reports: [...ALL_EXCEPT_RECEPCIONISTA, "RECEPCIONISTA"],
  // Comunicado 2026-12-30: a recepcionista também chama; os grupos que ela não vê vêm `null`.
  notifications: ALL_ROLES,
  // Comunicados 2026-11-16-auditoria-municipio e 2026-11-16-dev-acesso-total.
  "activity-logs": ["DEV", "SECRETARIO", "DIRETOR"],
  // Comunicado 2026-11-30-acs-procedimentos: catálogos só de leitura, para todos os cargos.
  "health-agents": ALL_ROLES,
  procedures: ALL_ROLES,
  "health-units": ALL_ROLES,
}

/** Roles da rota específica: `DELETE /apacs/:id` e tudo de `/documents` além do `POST` são restritos. */
function rolesFor(collection, method, rest) {
  if (collection === "apacs" && method === "DELETE") return OPERATIONAL_ROLES
  // Comunicados 2026-11-16-lgpd-users-e-pdf-apacs (seção 5) e 2026-11-16-dev-acesso-total.
  if (collection === "users" && method === "DELETE") return USER_DELETE_ROLES
  if (collection === "health-agents" && method !== "GET") return ALL_EXCEPT_RECEPCIONISTA
  if (collection === "documents" && !(method === "POST" && rest.length === 0)) return OPERATIONAL_ROLES
  return ACCESS[collection]
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const { values: flags } = parseArgs({
  options: {
    port: { type: "string", short: "p", default: process.env.PORT ?? "3000" },
    host: { type: "string", short: "h", default: process.env.HOST ?? "localhost" },
    reset: { type: "boolean", default: false },
  },
})

const PORT = Number.parseInt(flags.port, 10)
const HOST = flags.host

// ---------------------------------------------------------------------------
// Banco
// ---------------------------------------------------------------------------

// db.json é descartável (gitignored) e recriado a partir do seed versionado.
if (flags.reset && existsSync(DB_FILE)) rmSync(DB_FILE)
if (!existsSync(DB_FILE)) copyFileSync(SEED_FILE, DB_FILE)

if (flags.reset && existsSync(UPLOADS_DIR)) rmSync(UPLOADS_DIR, { recursive: true })
mkdirSync(UPLOADS_DIR, { recursive: true })

const db = new Low(new JSONFile(DB_FILE), {})
await db.read()

db.data ??= {}
db.data.users ??= []
db.data.apacs ??= []
db.data.itens ??= []
db.data.documents ??= []
// Mesma migration da API (comunicado 2026-12-01-tipos-documentos): documento antigo com `name` vira
// `OUTRO`, com o nome em `other_type`, sem número, e o protocolo antigo intacto.
for (const document of db.data.documents) {
  if (document.type !== undefined) continue
  const legacyName = String(document.name ?? "")
  document.type = "OUTRO"
  document.other_type = legacyName
  document.identification = legacyName
  delete document.name
}
db.data._credentials ??= []

const assistant = createAssistant({ send: (res, status, payload) => send(res, status, payload), readJsonBody })
const vaccination = createVaccination({ db, send: (res, status, payload) => send(res, status, payload), readJsonBody })
// Dados de exemplo do módulo de vacinação (só na primeira vez; `--reset` recria).
if (vaccination.seed()) await db.write()

const jsonServer = createApp(db, { logger: false })

// ---------------------------------------------------------------------------
// Fachadas de hash/criptografia
// ---------------------------------------------------------------------------

/** Imita `cpf_hash` / `cns_hash`. Determinístico, não é Argon2. */
const fakeHash = (value) => createHash("sha256").update(String(value)).digest("hex")

/** Imita `cpf_encrypted` / `cns_encrypted`. Reversível de propósito, para debug. */
const fakeEncrypt = (value) => `enc:${Buffer.from(String(value)).toString("base64url")}`

// ---------------------------------------------------------------------------
// JWT (HS256 de verdade, com segredo fixo)
// ---------------------------------------------------------------------------

const b64url = (value) => Buffer.from(value).toString("base64url")
const hmac = (data) => createHmac("sha256", JWT_SECRET).update(data).digest("base64url")

function signToken(payload) {
  const data = `${b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64url(JSON.stringify(payload))}`
  return `${data}.${hmac(data)}`
}

function verifyToken(token) {
  const [header, body, signature] = token.split(".")
  if (!header || !body || !signature) return null

  const expected = hmac(`${header}.${body}`)
  if (signature.length !== expected.length) return null
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null

  let payload
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"))
  } catch {
    return null
  }

  if (typeof payload?.exp !== "number" || payload.exp * 1000 <= Date.now()) return null

  return payload
}

// ---------------------------------------------------------------------------
// Respostas
// ---------------------------------------------------------------------------

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  "access-control-max-age": "86400",
}

function send(res, status, payload) {
  res.writeHead(status, { ...CORS_HEADERS, "content-type": "application/json; charset=utf-8" })
  res.end(JSON.stringify(payload, null, 2))
}

/** `{ status, body }` — formato usado pelos guards abaixo. */
const sendError = (res, error) => send(res, error.status, error.body)

const unauthorized = (message) => ({ status: 401, body: { message } })
const forbidden = () => ({ status: 403, body: { message: "Acesso negado. Privilégios insuficientes." } })

// ---------------------------------------------------------------------------
// Autenticação e autorização
// ---------------------------------------------------------------------------

function authenticate(req) {
  const header = req.headers.authorization
  if (!header) return { error: unauthorized("Token de autorização não fornecido.") }

  const parts = header.split(" ")
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
    return { error: unauthorized("Token mal formatado.") }
  }

  const payload = verifyToken(parts[1])
  if (!payload) return { error: unauthorized("Token inválido ou expirado.") }
  if (isSuspendedTenant(req)) return { error: unauthorized(SUSPENDED_MESSAGE) }

  // Troca de senha encerra as outras sessões (`2026-12-20-perfil-do-usuario`): token com versão velha cai.
  const record = db.data.users.find((item) => item.id === payload.id)
  if ((payload.tv ?? 0) !== (record?.token_version ?? 0)) {
    return { error: unauthorized("Sessão encerrada. Entre novamente.") }
  }

  return { user: { id: payload.id, cpf: payload.cpf, role: payload.role } }
}

function authorize(user, roles) {
  return roles.includes(user.role) ? {} : { error: forbidden() }
}

// ---------------------------------------------------------------------------
// Corpo da requisição
// ---------------------------------------------------------------------------

/**
 * Lê e parseia o corpo. Retorna `null` se o JSON for inválido ou não for um
 * objeto. Só pode ser usado em rotas que NÃO são delegadas ao json-server: o
 * parser dele (milliparsec) espera pelo evento `end` do stream e travaria a
 * requisição se o corpo já tivesse sido consumido aqui.
 */
async function readJsonBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  if (chunks.length === 0) return {}

  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"))
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// /auth
// ---------------------------------------------------------------------------

async function login(req, res) {
  const body = await readJsonBody(req)
  const invalid = () => send(res, 401, { message: "Credenciais inválidas." })

  if (!req.headers["x-tenant"]) return missingTenant(res)
  if (!body?.cpf || !body?.password) return invalid()
  if (isSuspendedTenant(req)) return send(res, 403, { statusCode: 403, error: "Forbidden", message: SUSPENDED_MESSAGE })

  const credential = db.data._credentials.find(
    (item) => item.cpf === String(body.cpf) && item.password === String(body.password)
  )
  if (!credential) {
    // CPF do município com senha errada → registro com o usuário; CPF desconhecido → `user: null`.
    const known = db.data._credentials.find((item) => item.cpf === String(body.cpf))
    recordActivity("LOGIN_FAILED", db.data.users.find((item) => item.id === known?.user_id))
    return invalid()
  }

  const user = db.data.users.find((item) => item.id === credential.user_id)
  if (!user) return invalid()

  const iat = Math.floor(Date.now() / 1000)
  const token = signToken({
    id: user.id,
    cpf: user.cpf_hash,
    role: user.role,
    tv: user.token_version ?? 0,
    iat,
    exp: iat + TOKEN_TTL_SECONDS,
  })

  recordActivity("LOGIN", user)
  return send(res, 200, { token })
}

// Municípios do `GET /auth/tenant` (`.docs/att-backend/2026-11-12-subdominio-por-municipio.md`).
// Só a validação do endereço é simulada: o mock não separa dados nem contas por município.
// `mari.pb` está suspenso (`.docs/att-backend/2026-11-13-municipio-suspenso.md`).
// Não há município padrão: sem `X-Tenant`, login e `/auth/tenant` dão `400`
// (`.docs/att-backend/2026-11-13-x-tenant-obrigatorio.md`).
// `logos` (`.docs/att-backend/2026-11-16-logos-municipio.md`): na API são URLs assinadas do R2 (1 h);
// aqui são os arquivos de `public/`, servidos pelo próprio front. Salgado fica sem logo (`null`).
const NO_LOGOS = { prefeitura: null, secretaria: null }
const TENANTS = [
  {
    name: "São José dos Ramos",
    slug: "saojosedosramos.pb",
    active: true,
    logos: { prefeitura: "/logo_prefeitura.png", secretaria: "/logo_secretaria.png" },
  },
  { name: "Salgado de São Félix", slug: "salgadodesaofelix.pb", active: true, logos: NO_LOGOS },
  { name: "Mari", slug: "mari.pb", active: false, logos: NO_LOGOS },
]
const missingTenant = (res) => send(res, 400, { message: "Município não informado." })
const SUSPENDED_MESSAGE = "Acesso deste município suspenso. Procure o suporte do ICOS."

function isSuspendedTenant(req) {
  const slug = req.headers["x-tenant"]
  if (!slug) return false
  return TENANTS.some((item) => item.slug === String(slug).toLowerCase() && !item.active)
}

function getTenant(req, res) {
  const slug = req.headers["x-tenant"]
  if (!slug) return missingTenant(res)

  const tenant = TENANTS.find((item) => item.slug === String(slug).toLowerCase())
  if (!tenant) return send(res, 404, { statusCode: 404, error: "Not Found", message: "Município não encontrado." })

  return send(res, 200, tenant)
}

async function handleAuth(req, res, segments) {
  const [action] = segments

  if (action === "tenant" && segments.length === 1 && req.method === "GET") {
    return getTenant(req, res)
  }

  if (action === "login" && segments.length === 1) {
    if (req.method !== "POST") return send(res, 404, { message: "Rota não encontrada." })
    return login(req, res)
  }

  // /auth/me e /auth/admin são autenticados
  const { user, error } = authenticate(req)
  if (error) return sendError(res, error)

  if (action === "me" && segments.length === 1 && req.method === "GET") {
    // A API passou a devolver também o `name` (05/12/2026); o token não traz o nome, então vem do cadastro.
    const record = db.data.users.find((item) => item.id === user.id)
    return send(res, 200, {
      ...toPublicUser(user),
      ...(record?.name ? { name: record.name } : {}),
      tenantId: "mock-tenant",
      tenant: TENANTS.find((item) => item.slug === String(req.headers["x-tenant"] ?? "").toLowerCase()) ?? TENANTS[0],
      avatarUrl: avatarUrlOf(record),
      createdAt: record?.created_at ?? new Date().toISOString(),
      nameChangeAvailableAt: nameChangeAvailableAt(record),
    })
  }

  if (action === "admin" && segments.length === 1 && req.method === "GET") {
    const denied = authorize(user, ALL_EXCEPT_RECEPCIONISTA).error
    if (denied) return sendError(res, denied)

    return send(res, 200, {
      message: "Bem-vindo à área SUPREMA, apenas pessoal autorizado pode obter esta mensagem",
      user,
    })
  }

  return send(res, 404, { message: "Rota não encontrada." })
}

// ---------------------------------------------------------------------------
// DELETE /users/:id
// ---------------------------------------------------------------------------

async function deleteUser(res, id, actor) {
  if (id === actor.id) return send(res, 400, { message: "Você não pode excluir o seu próprio usuário." })

  const target = db.data.users.find((item) => item.id === id)
  if (!target) return send(res, 404, { message: "Usuário não encontrado." })

  if (target.role === "DEV" && actor.role !== "DEV") {
    return send(res, 403, { message: "Seu cargo não pode excluir usuários com o cargo DEV." })
  }

  const managers = db.data.users.filter((item) => MANAGER_ROLES.includes(item.role))
  if (MANAGER_ROLES.includes(target.role) && managers.length <= 1) {
    return send(res, 409, { message: "O município ficaria sem nenhum gestor." })
  }

  db.data.users = db.data.users.filter((item) => item.id !== id)
  db.data._credentials = db.data._credentials.filter((item) => item.user_id !== id)
  await db.write()

  recordActivity(
    "USER_DELETED",
    db.data.users.find((item) => item.id === actor.id),
    { targetId: id, details: { name: target.name, role: target.role } }
  )
  res.writeHead(204).end()
}

// ---------------------------------------------------------------------------
// POST /users
// ---------------------------------------------------------------------------

async function createUser(req, res, creator) {
  const body = await readJsonBody(req)
  if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })

  const missing = ["name", "cpf", "password", "role"].filter((field) => !body[field])
  if (missing.length > 0) {
    return send(res, 400, { message: `Campos obrigatórios ausentes: ${missing.join(", ")}.` })
  }

  if (!ROLES.includes(body.role)) {
    return send(res, 400, { message: `Role inválida. Valores aceitos: ${ROLES.join(", ")}.` })
  }

  // Só `DEV` cria `DEV`, como na API real.
  if (body.role === "DEV" && creator.role !== "DEV") {
    return send(res, 403, { error: "Seu cargo não pode criar usuários com o cargo DEV." })
  }

  const cpf = String(body.cpf)
  if (db.data._credentials.some((item) => item.cpf === cpf)) {
    return send(res, 409, { error: "Já existe um usuário com este CPF." })
  }

  const now = new Date().toISOString()
  const user = {
    id: randomUUID(),
    name: stripAccents(body.name),
    cpf_hash: fakeHash(cpf),
    role: body.role,
    created_at: now,
    updated_at: now,
  }

  // A senha fica fora de `users` para não vazar no GET /users, que é servido
  // direto pelo json-server a partir do db.json.
  db.data.users.push(user)
  db.data._credentials.push({
    user_id: user.id,
    cpf,
    password: String(body.password),
    password_hash: fakeHash(body.password),
  })
  await db.write()

  // A doc documenta 200 (não 201) para este endpoint.
  return send(res, 200, user)
}

// ---------------------------------------------------------------------------
// POST /apacs
// ---------------------------------------------------------------------------

async function createApac(req, res) {
  // Como a API real: o 500 não expõe detalhe nenhum (o motivo só aparece no log do servidor).
  const fail = (details) => {
    console.warn("POST /apacs inválido:", Object.keys(details).join(", "))
    return send(res, 500, { error: "Erro ao criar Apac" })
  }

  const body = await readJsonBody(req)
  if (!body) return fail({ message: "Corpo da requisição deve ser um objeto JSON." })

  const details = {}
  if (!body.name) details.name = "Campo obrigatório."
  if (!String(body.cns ?? "").trim() && !String(body.cpf ?? "").trim()) details.cns = "Informe o CNS ou o CPF."
  if (!PROCEDURES.includes(body.procedure)) details.procedure = `Valores aceitos: ${PROCEDURES.join(", ")}.`
  if (!PRIORITIES.includes(body.priority)) details.priority = `Valores aceitos: ${PRIORITIES.join(", ")}.`
  const agent = healthAgents.find((item) => item.code === body.acs && item.active)
  if (!agent) details.acs = "ACS inexistente ou desativado."
  if (body.unit && !HEALTH_UNITS.some((unit) => unit.code === body.unit && unit.active)) {
    details.unit = "Unidade inexistente ou desativada."
  }
  if (body.birth_date != null && Number.isNaN(Date.parse(body.birth_date))) {
    details.birth_date = "Data inválida — use ISO 8601."
  }
  if (Object.keys(details).length > 0) return fail(details)

  const now = new Date().toISOString()
  const apac = {
    id: randomUUID(),
    name: stripAccents(body.name),
    birth_date: body.birth_date ? new Date(body.birth_date).toISOString() : null,
    ...(String(body.cns ?? "").trim() ? { cns: fakeEncrypt(body.cns) } : {}),
    cpf: body.cpf ? fakeEncrypt(body.cpf) : null,
    status: "PENDENTE", // `status` nunca vem do cliente
    municipality: body.municipality ? String(body.municipality) : null,
    ...(typeof body.note === "string" && body.note.trim() !== "" ? { note: body.note.trim() } : {}),
    procedure: body.procedure,
    priority: body.priority,
    acs: body.acs,
    ...(body.unit || agent.unit ? { unit: body.unit || agent.unit } : {}),
    has_pdf: false, // só vira `true` no `POST /apacs/:id/pdf/confirm`
    created_at: now,
    updated_at: now,
  }

  db.data.apacs.push(apac)
  await db.write()

  // Espelha a API real: o backend não recebe o PDF, só devolve uma presigned
  // URL pro cliente fazer o PUT direto no bucket (aqui, num endpoint local que
  // imita o R2, `exp` incluso).
  const uploadUrl = mockPdfUrl(apac.id, UPLOAD_TTL_MS)

  return send(res, 201, { apac, uploadUrl })
}

// ---------------------------------------------------------------------------
// POST /reports/apacs — espelha `.docs/temp/RELATORIO_APACS.md`
// ---------------------------------------------------------------------------

// Brasília/Fortaleza não tem horário de verão: offset fixo de -3h.
const BRT_OFFSET_MS = 3 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/** "YYYY-MM-DD" do instante no fuso de Brasília. */
function brtDay(ms) {
  return new Date(ms - BRT_OFFSET_MS).toISOString().slice(0, 10)
}

function countBy(list, key) {
  const result = {}
  for (const item of list) {
    const value = key(item)
    // Registros antigos do seed não têm todos os campos (ex.: `acs`).
    if (value == null) continue
    result[value] = (result[value] ?? 0) + 1
  }
  return result
}

function createdMs(apac) {
  return Date.parse(apac.created_at ?? apac.createdAt)
}

async function reportApacs(req, res, user) {
  const body = (await readJsonBody(req)) ?? {}
  const interval = body.interval ?? "day"
  if (interval !== "day" && interval !== "week") {
    return send(res, 400, { error: 'Valor inválido para "interval". Use um destes: day, week.' })
  }

  let start
  let end
  let prevStart
  let prevEnd

  if (body.startDate && body.endDate) {
    start = Date.parse(body.startDate)
    end = Date.parse(body.endDate)
    if (Number.isNaN(start) || Number.isNaN(end)) {
      return send(res, 400, { error: 'Datas inválidas. Envie "startDate" e "endDate" no formato ISO 8601.' })
    }
    const duration = end - start + 1
    prevEnd = start - 1
    prevStart = start - duration
  } else {
    const local = new Date(Date.now() - BRT_OFFSET_MS)
    const year = local.getUTCFullYear()
    const month = local.getUTCMonth()
    start = Date.UTC(year, month, 1) + BRT_OFFSET_MS
    end = Date.UTC(year, month + 1, 1) + BRT_OFFSET_MS - 1
    prevStart = Date.UTC(year, month - 1, 1) + BRT_OFFSET_MS
    prevEnd = start - 1
  }

  const apacs = db.data.apacs
  const inRange = (from, to) => apacs.filter((apac) => createdMs(apac) >= from && createdMs(apac) <= to)
  const inPeriod = inRange(start, end)
  const total = inPeriod.length
  const previousTotal = inRange(prevStart, prevEnd).length
  const difference = total - previousTotal

  const queue = apacs.filter((apac) => PENDING_STATUSES.includes(apac.status))
  const byPriority = Object.fromEntries(PRIORITIES.map((priority) => [priority, 0]))
  for (const apac of queue) byPriority[apac.priority] = (byPriority[apac.priority] ?? 0) + 1

  const perDay = countBy(inPeriod, (apac) => brtDay(createdMs(apac)))
  const points = []
  if (start <= end) {
    let cursor = Date.parse(`${brtDay(start)}T00:00:00Z`)
    const last = Date.parse(`${brtDay(end)}T00:00:00Z`)
    if (interval === "week") {
      // Recua até a segunda-feira (getUTCDay: 0 = domingo).
      cursor -= ((new Date(cursor).getUTCDay() + 6) % 7) * DAY_MS
    }
    const step = interval === "week" ? 7 * DAY_MS : DAY_MS
    for (; cursor <= last; cursor += step) {
      let count = 0
      for (let day = cursor; day < cursor + step; day += DAY_MS) {
        count += perDay[new Date(day).toISOString().slice(0, 10)] ?? 0
      }
      points.push({ date: new Date(cursor).toISOString().slice(0, 10), count })
    }
  }

  return send(res, 200, {
    period: { startDate: new Date(start).toISOString(), endDate: new Date(end).toISOString() },
    totalCreatedINperiod: total,
    comparisonWithPreviousPeriod: {
      previousPeriod: { startDate: new Date(prevStart).toISOString(), endDate: new Date(prevEnd).toISOString() },
      previousTotal,
      difference,
      percentChange: previousTotal === 0 ? null : Math.round((difference / previousTotal) * 1000) / 10,
    },
    countByStatusInPeriod: countBy(inPeriod, (apac) => apac.status),
    countByStatus: countBy(apacs, (apac) => apac.status),
    countByProcedureInPeriod: countBy(inPeriod, (apac) => apac.procedure),
    countByPriorityInPeriod: countBy(inPeriod, (apac) => apac.priority),
    countByAcsInPeriod: countBy(inPeriod, (apac) => apac.acs),
    countByMunicipalityInPeriod: countBy(inPeriod, (apac) => apac.municipality || "NAO_INFORMADO"),
    pendingQueue: { statuses: PENDING_STATUSES, total: queue.length, byPriority },
    createdOverTime: { interval, timeZone: "America/Fortaleza", points },
    // `.docs/att-backend/2026-11-16-relatorio-almoxarifado.md`: `null` para quem não acessa o almoxarifado.
    inventory: ACCESS.itens.includes(user.role) ? reportInventory(start, end) : null,
  })
}

const ITEM_STATUSES = ["DISPONIVEL", "EMPRESTADO"]

/** Seção `inventory` do relatório: `stock` é o estado atual; `movementsInPeriod` filtra por `dateTime`. */
function reportInventory(start, end) {
  const itens = db.data.itens
  const byType = Object.fromEntries(ITEM_TYPES.map((type) => [type, { items: 0, units: 0 }]))
  const byStatus = Object.fromEntries(ITEM_STATUSES.map((status) => [status, 0]))
  for (const item of itens) {
    byType[item.type] ??= { items: 0, units: 0 }
    byType[item.type].items += 1
    byType[item.type].units += item.amount
    byStatus[item.status] = (byStatus[item.status] ?? 0) + 1
  }

  const entries = { count: 0, units: 0 }
  const outputs = { count: 0, units: 0 }
  const outputsByDestination = {}
  const outputsByItem = new Map()
  for (const item of itens) {
    for (const movement of item.movements ?? []) {
      const at = Date.parse(movement.dateTime)
      if (Number.isNaN(at) || at < start || at > end) continue
      if (movement.movementType === "ENTRADA") {
        entries.count += 1
        entries.units += movement.amount
        continue
      }
      outputs.count += 1
      outputs.units += movement.amount
      const destination = (outputsByDestination[movement.destination] ??= { count: 0, units: 0 })
      destination.count += 1
      destination.units += movement.amount
      outputsByItem.set(item, (outputsByItem.get(item) ?? 0) + movement.amount)
    }
  }

  const topOutputItems = [...outputsByItem]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([item, units]) => ({ id: item.id, name: item.name, type: item.type, amount: item.amount, units }))

  return {
    stock: {
      totalItems: itens.length,
      totalUnits: itens.reduce((sum, item) => sum + item.amount, 0),
      lowStockCount: itens.filter((item) => (item.min_amount ?? 0) > 0 && item.amount < item.min_amount).length,
      byType,
      byStatus,
    },
    movementsInPeriod: {
      entries,
      outputs,
      balance: entries.units - outputs.units,
      outputsByDestination,
      topOutputItems,
    },
  }
}

// ---------------------------------------------------------------------------
// /documents
// ---------------------------------------------------------------------------

// Espelha `DOCUMENT_TYPE_LIST` em `src/lib/document.ts`. Como a API escreve cada tipo na `identification`.
const DOCUMENT_TYPE_IDENTIFICATION = {
  MEMORANDO: "MEMORANDO",
  OFICIO: "OFÍCIO",
  OFICIO_CIRCULAR: "OFÍCIO CIRCULAR",
  COMUNICACAO_INTERNA: "COMUNICAÇÃO INTERNA",
  REQUERIMENTO: "REQUERIMENTO",
  DESPACHO: "DESPACHO",
  PORTARIA: "PORTARIA",
  RELATORIO: "RELATÓRIO",
  SOLICITACAO: "SOLICITAÇÃO",
  NOTIFICACAO: "NOTIFICAÇÃO",
}
const DOCUMENT_TYPES = [...Object.keys(DOCUMENT_TYPE_IDENTIFICATION), "OUTRO"]

/** Mês e ano no horário da Paraíba (UTC−3), como a API. */
function paraibaMonthYear(iso) {
  const local = new Date(new Date(iso).getTime() - BRT_OFFSET_MS)
  return { mm: String(local.getUTCMonth() + 1).padStart(2, "0"), yyyy: local.getUTCFullYear() }
}

/** Próximo número do tipo no ano (todo "OUTRO" divide a mesma contagem). Recomeça em 1 em janeiro. */
function nextDocumentNumber(type, year, ignoreId) {
  const used = db.data.documents
    .filter((entry) => entry.id !== ignoreId && entry.type === type && entry.document_year === year)
    .map((entry) => entry.document_number ?? 0)
  return Math.max(0, ...used) + 1
}

const documentIdentification = (document) => {
  const label = document.type === "OUTRO" ? document.other_type : DOCUMENT_TYPE_IDENTIFICATION[document.type]
  return document.document_number === undefined ? label : `${label} Nº ${document.document_number}`
}

/** Valida `type`/`other_type` do corpo. `required` = criação. Devolve a mensagem de erro ou `null`. */
function documentTypeError(body, required) {
  if (body.type === undefined) return required ? "type é obrigatório." : null
  if (!DOCUMENT_TYPES.includes(body.type)) return `type inválido. Valores aceitos: ${DOCUMENT_TYPES.join(", ")}.`
  if (body.type === "OUTRO" && !String(body.other_type ?? "").trim()) {
    return "Informe o tipo do documento quando o tipo selecionado for OUTRO."
  }
  if (body.other_type !== undefined && String(body.other_type).length > 200) {
    return "other_type deve ter no máximo 200 caracteres."
  }
  return null
}

// Como a API: nomes de pessoas são gravados sem acento e sem cedilha.
const stripAccents = (value) => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "")

const foldAccents = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()

/** `?search` de documentos: tipo (código ou nome), texto do "Outro", protocolo e, se for só número, o número. */
function documentMatchesSearch(document, term) {
  const folded = foldAccents(term)
  const typeName = document.type === "OUTRO" ? "" : DOCUMENT_TYPE_IDENTIFICATION[document.type]
  return (
    foldAccents(document.type).includes(folded) ||
    foldAccents(typeName).includes(folded) ||
    foldAccents(document.other_type).includes(folded) ||
    String(document.protocol_number ?? "").includes(term) ||
    (/^\d+$/.test(term) && document.document_number === Number(term))
  )
}

async function createDocument(req, res) {
  const body = await readJsonBody(req)
  if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })

  const typeError = documentTypeError(body, true)
  if (typeError) return send(res, 400, { message: typeError })
  if (!DOCUMENT_DESTINATIONS.includes(body.destination)) {
    return send(res, 400, { message: `destination inválido. Valores aceitos: ${DOCUMENT_DESTINATIONS.join(", ")}.` })
  }
  if (body.destination === "OUTRO" && !body.other_destination) {
    return send(res, 400, { message: "other_destination é obrigatório quando destination é OUTRO." })
  }

  const now = new Date().toISOString()
  const { mm, yyyy } = paraibaMonthYear(now)
  const documentNumber = nextDocumentNumber(body.type, yyyy)
  // `name` enviado é ignorado (não dá erro), como na API.
  const document = {
    id: randomUUID(),
    protocol_number: `${mm}${yyyy}${String(documentNumber).padStart(5, "0")}`,
    type: body.type,
    ...(body.type === "OUTRO" ? { other_type: String(body.other_type).trim().toUpperCase() } : {}),
    document_number: documentNumber,
    document_year: yyyy,
    ...(body.note ? { note: String(body.note) } : {}),
    destination: body.destination,
    ...(body.destination === "OUTRO" ? { other_destination: String(body.other_destination) } : {}),
    status: "SOLICITADO", // `status` nunca vem do cliente
    createdAt: now,
    updatedAt: now,
  }
  document.identification = documentIdentification(document)

  db.data.documents.push(document)
  await db.write()

  // Espelha a API real: o backend não recebe o PDF, só devolve uma presigned URL
  // pro cliente fazer o PUT direto no bucket (aqui, num endpoint local que imita
  // o R2, `exp` incluso) — mesmo esquema de `createApac`.
  const uploadUrl = mockPdfUrl(document.id, UPLOAD_TTL_MS)

  return send(res, 201, { document, uploadUrl })
}

async function updateDocument(req, res, id) {
  const body = await readJsonBody(req)
  if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })

  const document = db.data.documents.find((entry) => entry.id === id)
  if (!document) return send(res, 404, { error: "Documento não encontrado." })

  if (body.status !== undefined && !DOCUMENT_STATUSES.includes(body.status)) {
    return send(res, 400, { message: `status inválido. Valores aceitos: ${DOCUMENT_STATUSES.join(", ")}.` })
  }
  const typeError = documentTypeError(body, false)
  if (typeError) return send(res, 400, { message: typeError })

  if (body.type !== undefined && body.type !== document.type) {
    // Tipo novo → próximo número do tipo novo, no ano em que o documento foi criado. Protocolo não muda.
    const year = document.document_year ?? paraibaMonthYear(document.createdAt).yyyy
    document.type = body.type
    document.document_number = nextDocumentNumber(body.type, year, document.id)
    document.document_year = year
  }
  if (document.type === "OUTRO" && body.other_type !== undefined) {
    document.other_type = String(body.other_type).trim().toUpperCase()
  }
  if (document.type !== "OUTRO") delete document.other_type
  document.identification = documentIdentification(document)
  if (body.note !== undefined) document.note = String(body.note)
  if (body.status !== undefined) document.status = body.status
  document.updatedAt = new Date().toISOString()

  await db.write()

  return send(res, 200, document)
}

/** `DELETE /documents/:id` — apaga o registro e o PDF (aqui, o arquivo em `uploads/`). 204 sem corpo; 404 se não existe. */
async function deleteDocument(res, id) {
  const index = db.data.documents.findIndex((entry) => entry.id === id)
  if (index === -1) return send(res, 404, { error: "Documento não encontrado." })

  db.data.documents.splice(index, 1)
  await db.write()
  rmSync(join(UPLOADS_DIR, `${id}.pdf`), { force: true })

  res.writeHead(204)
  return res.end()
}

// ---------------------------------------------------------------------------
// /profile — espelha `.docs/att-backend/2026-12-20-perfil-do-usuario.md`
// ---------------------------------------------------------------------------

const NAME_CHANGE_WINDOW_MS = 72 * 60 * 60 * 1000
const AVATAR_MIME = new Set(["image/jpeg", "image/png", "image/webp"])
const AVATAR_MAX_BYTES = 2 * 1024 * 1024
/** Chaves de foto pedidas e ainda não confirmadas: `key` -> { userId, contentType }. */
const pendingAvatars = new Map()

function avatarUrlOf(user) {
  return user?.avatar_file
    ? `http://${HOST}:${PORT}/mock-uploads/${user.avatar_file}?exp=${Date.now() + DOWNLOAD_TTL_MS}`
    : null
}

/** `null` = pode trocar agora; senão o instante (ISO) em que volta a poder. */
function nameChangeAvailableAt(user) {
  if (!user?.name_changed_at) return null
  const at = new Date(user.name_changed_at).getTime() + NAME_CHANGE_WINDOW_MS
  return at > Date.now() ? new Date(at).toISOString() : null
}

async function handleProfile(req, res, segments, actor, searchParams) {
  const record = db.data.users.find((item) => item.id === actor.id)
  if (!record) return send(res, 404, { message: "Usuário não encontrado." })
  const [first, second] = segments
  const bad = (message) => send(res, 400, { statusCode: 400, error: "Bad Request", message })

  // PATCH /profile — nome (uma troca a cada 72 h).
  if (segments.length === 0 && req.method === "PATCH") {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })
    const name = stripAccents(body.name ?? "").trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR")
    if (name.length < 2 || name.length > 100) return send(res, 400, { statusCode: 400, error: "Bad Request", message: "body/name must NOT have fewer than 2 characters" })

    if (name === record.name) return bad("O nome informado é igual ao atual.")
    const until = nameChangeAvailableAt(record)
    if (until) {
      const when = new Date(until).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }).replace(", ", " às ")
      res.setHeader("retry-after", Math.ceil((new Date(until).getTime() - Date.now()) / 1000))
      return send(res, 429, { statusCode: 429, error: "Too Many Requests", message: `Você poderá alterar o nome novamente em ${when}.` })
    }

    const from = record.name
    record.name = name
    record.name_changed_at = new Date().toISOString()
    record.updated_at = record.name_changed_at
    await db.write()
    recordActivity("PROFILE_NAME_UPDATED", record, { details: { from, to: name } })
    return send(res, 200, { name, nameChangeAvailableAt: nameChangeAvailableAt(record) })
  }

  // POST /profile/avatar/(upload-url|confirm)
  if (first === "avatar" && segments.length === 2 && req.method === "POST") {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })

    if (second === "upload-url") {
      if (!AVATAR_MIME.has(body.contentType)) return bad("body/contentType must be equal to one of the allowed values")
      const key = `avatars-${record.id}-${randomUUID()}`
      pendingAvatars.set(key, { userId: record.id, contentType: body.contentType })
      return send(res, 200, {
        uploadUrl: `http://${HOST}:${PORT}/mock-uploads/${key}?exp=${Date.now() + UPLOAD_TTL_MS}`,
        key,
      })
    }

    if (second === "confirm") {
      const pending = typeof body.key === "string" ? pendingAvatars.get(body.key) : undefined
      if (!pending || pending.userId !== record.id) return bad("Chave de foto inválida.")
      const path = join(UPLOADS_DIR, body.key)
      if (!existsSync(path)) {
        return send(res, 409, { error: "Arquivo não encontrado. Envie a foto antes de confirmar." })
      }
      const size = (await readFile(path)).length
      const storedType = existsSync(contentTypePath(body.key)) ? (await readFile(contentTypePath(body.key), "utf8")).trim() : ""
      if (size > AVATAR_MAX_BYTES || storedType !== pending.contentType) {
        rmSync(path, { force: true })
        pendingAvatars.delete(body.key)
        return bad("A foto precisa ser PNG, JPEG ou WEBP com até 2 MB.")
      }

      // A foto anterior é apagada depois que a nova ficou gravada.
      const previous = record.avatar_file
      record.avatar_file = body.key
      await db.write()
      pendingAvatars.delete(body.key)
      if (previous) {
        rmSync(join(UPLOADS_DIR, previous), { force: true })
        rmSync(contentTypePath(previous), { force: true })
      }
      recordActivity("PROFILE_AVATAR_UPDATED", record)
      return send(res, 200, { avatarUrl: avatarUrlOf(record) })
    }
  }

  // POST /profile/password
  if (first === "password" && segments.length === 1 && req.method === "POST") {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })
    const next = String(body.newPassword ?? "")
    if (next.length < 8) return bad("body/newPassword must NOT have fewer than 8 characters")

    const credential = db.data._credentials.find((item) => item.user_id === record.id)
    if (!credential || credential.password !== String(body.currentPassword ?? "")) {
      return bad("Senha atual incorreta.")
    }
    if (next === credential.password) return bad("A nova senha deve ser diferente da atual.")

    credential.password = next
    record.token_version = (record.token_version ?? 0) + 1
    await db.write()
    recordActivity("PROFILE_PASSWORD_CHANGED", record, { details: { sessionsRevoked: true } })

    const iat = Math.floor(Date.now() / 1000)
    const token = signToken({ id: record.id, cpf: record.cpf_hash, role: record.role, tv: record.token_version, iat, exp: iat + TOKEN_TTL_SECONDS })
    return send(res, 200, { token })
  }

  // GET /profile/activity — só as ações do próprio usuário, sem `PLATFORM_*` (o `user` delas é nulo).
  if (first === "activity" && segments.length === 1 && req.method === "GET") {
    const page = Number(searchParams.get("page") ?? 1)
    const pageSize = Number(searchParams.get("pageSize") ?? 50)
    if (!Number.isInteger(page) || page < 1) return bad("querystring/page must be >= 1")
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) return bad("querystring/pageSize must be <= 100")
    const action = searchParams.get("action")
    if (action && activityArea(action) === null) return bad("querystring/action must be equal to one of the allowed values")

    const mine = activityLogs.filter((log) => log.user?.id === record.id && (!action || log.action === action))
    return send(res, 200, {
      data: mine.slice((page - 1) * pageSize, page * pageSize),
      pagination: { page, pageSize, total: mine.length, totalPages: Math.ceil(mine.length / pageSize) },
    })
  }

  return send(res, 404, { message: "Rota não encontrada." })
}

// ---------------------------------------------------------------------------
// GET /activity-logs — espelha `.docs/att-backend/2026-11-16-auditoria-municipio.md`
// ---------------------------------------------------------------------------

/**
 * Registro de atividade em memória (some ao reiniciar). Começa com ações fictícias relativas a
 * "agora" e ganha registros reais de `LOGIN`/`LOGIN_FAILED` e `APAC_PDF_VIEWED` enquanto o mock roda.
 */
const activityLogs = []

function publicLogUser(user) {
  return user ? { id: user.id, name: user.name, role: user.role } : null
}

function recordActivity(action, user, { targetId = null, details = null } = {}) {
  activityLogs.unshift({
    id: randomUUID(),
    action,
    created_at: new Date().toISOString(),
    target_id: targetId,
    details,
    user: publicLogUser(user),
  })
}

function seedActivityLogs() {
  const users = db.data.users
  const apacs = db.data.apacs
  const pick = (index) => users[index % Math.max(users.length, 1)]
  const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000).toISOString()
  const entry = (minutes, action, user, targetId = null, details = null) => ({
    id: randomUUID(),
    action,
    created_at: minutesAgo(minutes),
    target_id: targetId,
    details,
    user: publicLogUser(user),
  })
  const apacId = (index) => apacs[index % Math.max(apacs.length, 1)]?.id ?? null
  const platform = { source: "PLATAFORMA", platformAdmin: "Suporte ICO Saúde" }

  activityLogs.push(
    entry(12, "APAC_PDF_VIEWED", pick(4), apacId(0)),
    entry(40, "APAC_UPDATED", pick(4), apacId(1), { fields: ["status", "acs"] }),
    entry(65, "LOGIN", pick(4)),
    entry(120, "PLATFORM_USER_PASSWORD_RESET", null, pick(0)?.id, { ...platform, userName: pick(0)?.name }),
    entry(180, "ITEM_MOVEMENT", pick(1), null),
    entry(240, "USER_CREATED", pick(2), null, { name: "PEDRO LINS", role: "RECEPCIONISTA", source: "MUNICIPIO" }),
    entry(300, "APAC_CREATED", pick(3), apacId(2)),
    entry(360, "APAC_PDF_CONFIRMED", pick(3), apacId(2)),
    entry(420, "LOGIN_FAILED", null),
    entry(600, "DOCUMENT_CREATED", pick(3), null),
    entry(900, "ITEM_CREATED", pick(1), null, { name: "Seringa 10 ml" }),
    entry(1440, "APAC_PDF_VIEWED", pick(5), apacId(3)),
    entry(2 * 1440, "PLATFORM_USER_UPDATED", null, pick(1)?.id, {
      ...platform,
      userName: pick(1)?.name,
      role: { from: "RECEPCIONISTA", to: "REGULADOR" },
    }),
    entry(3 * 1440, "USER_DELETED", pick(2), null, { name: "MARCOS TEIXEIRA", role: "REGULADOR" }),
    entry(4 * 1440, "APAC_DELETED", pick(0), null, { deletedUserId: null }),
    entry(5 * 1440, "DOCUMENT_UPDATED", null, null, { deletedUserId: "usuario-excluido" }),
    entry(6 * 1440, "PLATFORM_USER_CREATED", null, pick(0)?.id, { ...platform, name: pick(0)?.name, role: pick(0)?.role }),
    entry(20 * 1440, "PLATFORM_TENANT_CREATED", null, null, platform),
    entry(30, "HEALTH_AGENT_CREATED", pick(2), null, { name: "ALINE SOUZA" }),
    entry(90, "PATIENT_UPDATED", pick(3), null),
    entry(200, "LAB_REPORT_RELEASED", pick(1), null),
    entry(320, "LAB_SLOTS_CREATED", pick(1), null),
    entry(500, "VACCINATION_DOSE_APPLIED", pick(2), null, { vaccine: "Pentavalente", dose_label: "1ª dose" }),
    entry(700, "PRONTUARIO_EVOLUTION_CREATED", pick(5), null),
    entry(800, "APAC_REVIEW_RESPONDED", pick(5), apacId(0))
  )
  activityLogs.sort((x, y) => y.created_at.localeCompare(x.created_at))
}

// Depois de `activityLogs` existir e do banco carregado (top-level await acima).
seedActivityLogs()

/** Módulo de cada ação (comunicado 2026-12-29-auditoria-por-modulo), pelo prefixo; `PLATFORM_*` vem primeiro. */
const ACTIVITY_AREA_PREFIXES = [
  ["PLATFORM_", "SUPORTE"], ["LOGIN", "ACESSO"], ["USER_", "USUARIOS"], ["PROFILE_", "PERFIL"],
  ["PATIENT_", "CADASTROS"], ["HEALTH_AGENT_", "CADASTROS"], ["APAC_", "APACS"], ["DOCUMENT_", "OFICIOS"],
  ["ITEM_", "ALMOXARIFADO"], ["VACCINATION_", "VACINACAO"], ["LAB_", "LABORATORIO"], ["PRONTUARIO_", "PRONTUARIO"],
  ["ASSISTANT_", "ASSISTENTE"],
]

const ACTIVITY_AREAS = new Set(ACTIVITY_AREA_PREFIXES.map(([, area]) => area))

function activityArea(action) {
  return ACTIVITY_AREA_PREFIXES.find(([prefix]) => action.startsWith(prefix))?.[1] ?? null
}

/** Paginado como as listagens (`page`, `pageSize` 1–100), filtros `area`, `action` e `userId`; sem IP. */
function listActivityLogs(res, searchParams) {
  const page = Number(searchParams.get("page") ?? 1)
  const pageSize = Number(searchParams.get("pageSize") ?? 50)
  if (!Number.isInteger(page) || page < 1) return send(res, 400, { message: "querystring/page must be >= 1" })
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    return send(res, 400, { message: "querystring/pageSize must be <= 100" })
  }

  const action = searchParams.get("action")
  if (action && activityArea(action) === null) return send(res, 400, { message: "querystring/action must be equal to one of the allowed values" })
  const area = searchParams.get("area")
  if (area !== null && !ACTIVITY_AREAS.has(area)) {
    return send(res, 400, { message: "querystring/area must be equal to one of the allowed values" })
  }
  const userId = searchParams.get("userId")

  const filtered = activityLogs.filter(
    (log) =>
      (!area || activityArea(log.action) === area) &&
      (!action || log.action === action) &&
      (!userId || log.user?.id === userId)
  )
  const total = filtered.length
  return send(res, 200, {
    data: filtered.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  })
}

// ---------------------------------------------------------------------------
// GET /health-agents e GET /procedures — comunicado 2026-11-30-acs-procedimentos
// ---------------------------------------------------------------------------

/**
 * O mock não tem painel admin: procedimentos e unidades são fixos, e os ACS vivem em memória
 * (`healthAgents`), com o nome derivado do código.
 */
function listCatalog(res, collection, params) {
  const procedures = () =>
    PROCEDURES.map((code) => ({
      id: `procedures-${code}`,
      code,
      name: code.replaceAll("_", " "),
      active: true,
      created_at: MOCK_DATE,
      updated_at: MOCK_DATE,
    }))
  const source =
    collection === "procedures" ? procedures() : collection === "health-units" ? HEALTH_UNITS : healthAgents
  const search = (params.get("search") ?? "").trim().toLowerCase()
  const active = params.get("active")
  const items = source
    .filter((item) => (search === "" ? true : item.name.toLowerCase().includes(search)))
    .filter((item) => (active === null ? true : String(item.active) === active))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
  return send(res, 200, items)
}

/** `POST`/`PATCH`/`DELETE /health-agents` — comunicado 2026-12-29-unidades-de-saude. */
async function writeHealthAgent(req, res, method, id) {
  const agent = healthAgents.find((item) => item.id === id)
  if (method !== "POST" && !agent) return send(res, 404, { message: "ACS não encontrado." })
  const apacs = (code) => db.data.apacs.filter((apac) => apac.acs === code).length

  if (method === "DELETE") {
    if (apacs(agent.code) > 0) return send(res, 409, { message: "Há APACs com este ACS. Desative em vez de excluir." })
    healthAgents = healthAgents.filter((item) => item !== agent)
    res.writeHead(204)
    return res.end()
  }

  const body = (await readJsonBody(req)) ?? {}
  const name = body.name === undefined ? agent?.name : String(body.name).trim()
  const unit = body.unit === undefined ? agent?.unit : body.unit
  if (!name) return send(res, 400, { message: "Informe o nome do ACS." })
  // ACS antigo pode não ter unidade; quem cria ou troca precisa mandar uma válida.
  if ((method === "POST" || body.unit !== undefined) && !HEALTH_UNITS.some((item) => item.code === unit)) {
    return send(res, 400, { message: "Unidade de saúde inválida." })
  }

  const now = new Date().toISOString()
  if (method === "PATCH") {
    Object.assign(agent, { name, unit, updated_at: now })
    if (typeof body.active === "boolean") agent.active = body.active
    return send(res, 200, { ...agent, apacs: apacs(agent.code) })
  }

  const code = stripAccents(name)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
  if (healthAgents.some((item) => item.code === code)) return send(res, 409, { message: "Código de ACS repetido." })
  const created = { id: randomUUID(), code, name, unit, active: true, created_at: now, updated_at: now }
  healthAgents.push(created)
  return send(res, 201, { ...created, apacs: 0 })
}

// ---------------------------------------------------------------------------
// GET /notifications — espelha `.docs/att-backend/2026-11-12-notificacoes-e-estoque-minimo.md`
// ---------------------------------------------------------------------------

const NOTIFICATION_LIMIT = 10
const URGENT_QUEUE_STATUSES = PENDING_STATUSES

// `support` (comunicado 2026-11-16-lgpd-users-e-pdf-apacs, seção 3): ações da plataforma no município.
const SUPPORT_DAYS = 30
const SUPPORT_ROLES = ["DEV", "SECRETARIO", "DIRETOR"]

/**
 * O mock não tem painel admin: gera ações fictícias relativas a "agora", com nomes de usuários da
 * base. Só `DEV`/`SECRETARIO`/`DIRETOR` recebem; os outros cargos, `null`.
 */
function supportActivity(user) {
  if (!SUPPORT_ROLES.includes(user.role)) return null

  const [first, second] = db.data.users
  const ago = (days) => new Date(Date.now() - days * DAY_MS).toISOString()
  const items = [
    {
      id: "mock-support-1",
      action: "PLATFORM_USER_PASSWORD_RESET",
      created_at: ago(0.1),
      target_id: first?.id ?? null,
      details: { userName: first?.name ?? "USUÁRIO", source: "PLATAFORMA", platformAdmin: "Suporte ICO Saúde" },
    },
    {
      id: "mock-support-2",
      action: "PLATFORM_USER_UPDATED",
      created_at: ago(2),
      target_id: second?.id ?? null,
      details: {
        userName: second?.name ?? "USUÁRIO",
        role: { from: "RECEPCIONISTA", to: "REGULADOR" },
        source: "PLATAFORMA",
        platformAdmin: "Suporte ICO Saúde",
      },
    },
    {
      id: "mock-support-3",
      action: "PLATFORM_USER_CREATED",
      created_at: ago(6),
      target_id: first?.id ?? null,
      details: { name: first?.name ?? "USUÁRIO", role: first?.role ?? "DEV", source: "PLATAFORMA", platformAdmin: "Suporte ICO Saúde" },
    },
    {
      id: "mock-support-4",
      action: "PLATFORM_TENANT_CREATED",
      created_at: ago(20),
      target_id: null,
      details: { source: "PLATAFORMA", platformAdmin: "Suporte ICO Saúde" },
    },
  ]

  return { count: items.length, days: SUPPORT_DAYS, items }
}

/** Alertas calculados na hora: itens com `amount < min_amount` e APACs urgentes na fila. */
function getNotifications(res, user) {
  if (user.role === "RECEPCIONISTA") {
    return send(res, 200, { total: 0, lowStock: null, urgentApacs: null, support: null })
  }

  const lowStock = db.data.itens
    .filter((item) => (item.min_amount ?? 0) > 0 && item.amount < item.min_amount)
    .sort((a, b) => a.amount - b.amount)

  // O mock não tem `protocol_number` nas APACs: usa a posição na base como substituto.
  const urgent = db.data.apacs
    .map((apac, index) => ({ apac, protocol: apac.protocol_number ?? index + 1 }))
    .filter(({ apac }) => apac.priority === "URGENTE" && URGENT_QUEUE_STATUSES.includes(apac.status))
    .sort((a, b) => createdAtMs(a.apac) - createdAtMs(b.apac))

  return send(res, 200, {
    total: lowStock.length + urgent.length,
    lowStock: {
      count: lowStock.length,
      items: lowStock.slice(0, NOTIFICATION_LIMIT).map(({ id, name, type, amount, min_amount }) => ({
        id,
        name,
        type,
        amount,
        min_amount,
      })),
    },
    urgentApacs: {
      count: urgent.length,
      statuses: URGENT_QUEUE_STATUSES,
      items: urgent.slice(0, NOTIFICATION_LIMIT).map(({ apac, protocol }) => ({
        id: apac.id,
        protocol_number: protocol,
        name: apac.name,
        procedure: apac.procedure,
        status: apac.status,
        created_at: apac.created_at ?? apac.createdAt,
      })),
    },
    // Não entra no `total`: vai para um card próprio da tela inicial.
    support: supportActivity(user),
  })
}

// ---------------------------------------------------------------------------
// POST /itens
// ---------------------------------------------------------------------------

const MAX_ITEM_AMOUNT = 1_000_000

/** `amount` de item/movimento: inteiro entre `min` e 1.000.000 — mensagens no formato do validador da API. */
function validateAmount(amount, min) {
  if (!Number.isFinite(amount)) return "body/amount must be number"
  if (!Number.isInteger(amount)) return "body/amount must be integer"
  if (amount < min) return `body/amount must be >= ${min}`
  if (amount > MAX_ITEM_AMOUNT) return `body/amount must be <= ${MAX_ITEM_AMOUNT}`
  return null
}

/** `PATCH /itens/:id` — `amount` é ignorado (estoque só muda por movimentação). 404 se não existe. */
async function updateItem(req, res, id) {
  const body = await readJsonBody(req)
  if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })

  const item = db.data.itens.find((entry) => entry.id === id)
  if (!item) return send(res, 404, { error: "Item não encontrado." })

  if (body.type !== undefined && !ITEM_TYPES.includes(body.type)) {
    return send(res, 400, { message: `type inválido. Valores aceitos: ${ITEM_TYPES.join(", ")}.` })
  }
  if (body.status !== undefined && !["DISPONIVEL", "EMPRESTADO"].includes(body.status)) {
    return send(res, 400, { message: "status inválido. Valores aceitos: DISPONIVEL, EMPRESTADO." })
  }
  // `min_amount` é editável (só o limite do alerta) — `null` vale 0.
  if (body.min_amount !== undefined) {
    const minAmount = body.min_amount === null ? 0 : Number(body.min_amount)
    const minError = validateAmount(minAmount, 0)?.replace("amount", "min_amount")
    if (minError) return send(res, 400, { statusCode: 400, error: "Bad Request", message: minError })
    item.min_amount = minAmount
  }

  if (body.name !== undefined) item.name = String(body.name)
  if (body.description !== undefined) item.description = String(body.description)
  if (body.type !== undefined) item.type = body.type
  if (body.status !== undefined) item.status = body.status

  await db.write()

  return send(res, 200, withImageUrl(item))
}

async function createItem(req, res, user) {
  const fail = (details) => {
    console.warn("POST /itens inválido:", Object.keys(details).join(", "))
    return send(res, 500, { error: "Erro ao criar item" })
  }

  const body = await readJsonBody(req)
  if (!body) return fail({ message: "Corpo da requisição deve ser um objeto JSON." })

  const details = {}
  if (!body.name) details.name = "Campo obrigatório."
  if (!ITEM_TYPES.includes(body.type)) details.type = `Valores aceitos: ${ITEM_TYPES.join(", ")}.`
  if (Object.keys(details).length > 0) return fail(details)

  const minAmount = body.min_amount != null ? Number(body.min_amount) : 0
  const minAmountError = validateAmount(minAmount, 0)?.replace("amount", "min_amount")
  if (minAmountError) return send(res, 400, { statusCode: 400, error: "Bad Request", message: minAmountError })

  const name = String(body.name)

  const item = {
    id: randomUUID(),
    name,
    status: "DISPONIVEL", // definido no backend, não vem do cliente
    amount: 0, // nasce zerado; `amount` no corpo é ignorado, como na API
    min_amount: minAmount,
    has_image: false, // só vira `true` no `POST /itens/:id/image/confirm`
    type: body.type,
    ...(body.description ? { description: String(body.description) } : {}),
    movements: [],
  }

  db.data.itens.push(item)
  await db.write()

  // Espelha a API real: o backend nunca recebe a imagem, só devolve uma
  // presigned URL pro cliente fazer o PUT direto no bucket — sempre, mesmo
  // sem o cliente ter escolhido uma foto (mesmo esquema do PDF das APACs).
  // Sem `image_type`/restrição de Content-Type: a key é `itens/<id>`, sem
  // extensão, e o upload aceita qualquer mime de imagem.
  const uploadUrl = mockItemImageUrl(item.id, UPLOAD_TTL_MS)

  return send(res, 201, { item, uploadUrl })
}

// ---------------------------------------------------------------------------
// POST /itens/:id/movements
// ---------------------------------------------------------------------------

async function createItemMovement(req, res, itemId, user) {
  const body = await readJsonBody(req)
  if (!body) return send(res, 400, { error: "Corpo da requisição deve ser um objeto JSON." })

  if (!MOVEMENT_TYPES.includes(body.movementType)) {
    return send(res, 400, { message: `movementType inválido. Valores aceitos: ${MOVEMENT_TYPES.join(", ")}.` })
  }

  const amount = Number(body.amount)
  const amountError = validateAmount(amount, 1)
  if (amountError) return send(res, 400, { statusCode: 400, error: "Bad Request", message: amountError })

  if (!body.destination) {
    return send(res, 400, { message: "destination é obrigatório." })
  }

  // `movementId` opcional desde 2026-12-04 (comprovante-movimentacao-opcional): sem ele, registra sem foto.
  const hasMovementId = body.movementId !== undefined && body.movementId !== null
  if (hasMovementId && (typeof body.movementId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.movementId))) {
    return send(res, 400, { error: "body/movementId must match pattern" })
  }

  const item = db.data.itens.find((entry) => entry.id === itemId)
  if (!item) return send(res, 404, { error: "Item não encontrado." })

  if (hasMovementId && (item.movements ?? []).some((entry) => entry.id === body.movementId)) {
    return send(res, 409, { error: "Esta movimentação já foi registrada." })
  }
  if (hasMovementId && !existsSync(join(UPLOADS_DIR, movementImageFilename(body.movementId)))) {
    return send(res, 409, { error: "Anexe a imagem de comprovação antes de registrar a movimentação." })
  }

  const author = db.data.users.find((entry) => entry.id === user.id)
  if (!author) return send(res, 404, { error: "Usuário não encontrado." })

  if (body.movementType === "SAIDA" && amount > item.amount) {
    return send(res, 400, { error: "Estoque insuficiente para esta saída." })
  }

  item.amount = body.movementType === "ENTRADA" ? item.amount + amount : item.amount - amount

  const destination = String(body.destination)
  const description =
    body.movementType === "ENTRADA"
      ? `${author.name} registrou a adição de ${amount} unidades de ${item.name} ao estoque.`
      : `${author.name} registrou a saída de ${amount} unidades de ${item.name} vindas de ${destination} ao estoque.`

  const movement = {
    id: hasMovementId ? body.movementId : randomUUID(),
    has_image: hasMovementId,
    itemId: item.id,
    userId: user.id,
    movementType: body.movementType,
    amount,
    destination,
    description,
    dateTime: new Date().toISOString(),
  }

  item.movements ??= []
  item.movements.unshift(movement)

  await db.write()

  return send(res, 201, { item: withImageUrl(item) })
}

/**
 * `POST /itens/:id/movements/:movementId/image/(upload-url|confirm)` — anexa o comprovante a uma
 * movimentação registrada sem foto. Comprovante não se troca: `upload-url` dá `409` se já houver.
 */
async function handleMovementImage(res, itemId, movementId, action, user) {
  const item = db.data.itens.find((entry) => entry.id === itemId)
  const movement = item?.movements?.find((entry) => entry.id === movementId)
  if (!movement) return send(res, 404, { error: "Movimentação não encontrada." })

  if (action === "upload-url") {
    if (movement.has_image) return send(res, 409, { error: "Esta movimentação já tem comprovante." })
    return send(res, 200, { uploadUrl: mockMovementImageUrl(movementId, UPLOAD_TTL_MS) })
  }

  if (!existsSync(join(UPLOADS_DIR, movementImageFilename(movementId)))) {
    return send(res, 409, { error: "A imagem de comprovação não foi enviada. Envie o arquivo e tente de novo." })
  }
  if (!movement.has_image) {
    movement.has_image = true
    recordActivity("ITEM_MOVEMENT_IMAGE_CONFIRMED", db.data.users.find((entry) => entry.id === user?.id), {
      targetId: item.id,
      details: { name: item.name, movementId },
    })
    await db.write()
  }
  return send(res, 200, { item: withImageUrl(item) })
}

/** `POST /itens/:id/movements/upload-url` — reserva um `movementId` e devolve a URL do comprovante. Não grava nada. */
function requestMovementUploadUrl(res, itemId) {
  if (!db.data.itens.some((entry) => entry.id === itemId)) return send(res, 404, { error: "Item não encontrado." })
  const movementId = randomUUID()
  return send(res, 200, { movementId, uploadUrl: mockMovementImageUrl(movementId, UPLOAD_TTL_MS) })
}

// ---------------------------------------------------------------------------
// /mock-uploads/:filename — imita as presigned URLs (PUT de upload, GET de
// download) que a API real gera a partir do Cloudflare R2, tanto para o PDF
// das APACs quanto para a imagem dos itens.
// ---------------------------------------------------------------------------

function mockPdfUrl(id, ttlMs) {
  return `http://${HOST}:${PORT}/mock-uploads/${id}.pdf?exp=${Date.now() + ttlMs}`
}

/** Injeta `pdf_url` (e `has_pdf`, `false` em registros antigos) em cada APAC/ofício, como a API real faz. */
function withPdfUrl(record, ttlMs = DOWNLOAD_TTL_MS) {
  return record?.id ? { ...record, has_pdf: record.has_pdf ?? false, pdf_url: mockPdfUrl(record.id, ttlMs) } : record
}

/** APACs: `pdf_url` com 5 min de validade (ofícios seguem com 1h). */
const withApacPdfUrl = (apac) => withPdfUrl(apac, APAC_PDF_DOWNLOAD_TTL_MS)

/** `GET`/`POST /users` não expõem CPF em nenhuma forma (sem `cpf_hash`/`cpf_encrypted`), como a API real. */
function toPublicUser(user) {
  if (!user?.id) return user
  const { cpf_hash, cpf_encrypted, avatar_file, name_changed_at, token_version, ...rest } = user
  // `avatarUrl` (link de 1 h, ou `null` sem foto) vem em `GET /users` desde 2026-12-20-perfil-do-usuario.
  return "role" in rest && "name" in rest ? { ...rest, avatarUrl: avatarUrlOf(user) } : rest
}

/**
 * `POST /apacs/:id/pdf/upload-url`, `/confirm` e `/download-url` — espelham
 * `.docs/temp/CONTRATO_PDF_APACS.md`. O `confirm` confere se o arquivo chegou em
 * `uploads/` antes de marcar `has_pdf` (409 se não chegou).
 */
async function handleApacPdf(res, id, action, user) {
  const apac = db.data.apacs.find((item) => item.id === id)
  if (!apac) return send(res, 404, { error: "APAC não encontrada." })

  if (action === "upload-url") return send(res, 200, { uploadUrl: mockPdfUrl(id, UPLOAD_TTL_MS) })

  // Comunicado 2026-11-16-lgpd-users-e-pdf-apacs, seção 4. A API real grava `APAC_PDF_VIEWED` no
  // registro de atividade; o mock não tem esse registro.
  if (action === "download-url") {
    if (!apac.has_pdf) return send(res, 409, { message: "Esta APAC não tem PDF confirmado." })
    recordActivity("APAC_PDF_VIEWED", db.data.users.find((item) => item.id === user?.id), { targetId: id })
    return send(res, 200, { downloadUrl: mockPdfUrl(id, APAC_PDF_DOWNLOAD_TTL_MS) })
  }

  if (!existsSync(join(UPLOADS_DIR, `${id}.pdf`))) {
    return send(res, 409, {
      error: "O PDF ainda não foi recebido. Envie o arquivo pela uploadUrl e confirme de novo.",
    })
  }

  apac.has_pdf = true
  apac.updated_at = new Date().toISOString()
  await db.write()
  return send(res, 200, withApacPdfUrl(apac))
}

// Nome do arquivo em disco não usa `/` — só a chave lógica (`itens/<id>`, sem
// extensão, como a API real) imita o path do bucket.
function itemImageFilename(id) {
  return `itens-${id}`
}

function mockItemImageUrl(id, ttlMs) {
  return `http://${HOST}:${PORT}/mock-uploads/${itemImageFilename(id)}?exp=${Date.now() + ttlMs}`
}

/**
 * `POST /itens/:id/image/upload-url` e `POST /itens/:id/image/confirm` — espelham
 * `.docs/att-backend/2026-11-12-imagem-itens-almoxarifado.md`. O `confirm` confere se o
 * arquivo chegou em `uploads/` antes de marcar `has_image` (409 se não chegou) e devolve
 * o item **sem** `image_url`, como o `PATCH` da API real.
 */
async function handleItemImage(res, id, action) {
  const item = db.data.itens.find((entry) => entry.id === id)
  if (!item) return send(res, 404, { error: "Item não encontrado." })

  if (action === "upload-url") return send(res, 200, { uploadUrl: mockItemImageUrl(id, UPLOAD_TTL_MS) })

  if (!existsSync(join(UPLOADS_DIR, itemImageFilename(id)))) {
    return send(res, 409, {
      error: "A imagem ainda não foi recebida. Envie o arquivo pela uploadUrl e confirme de novo.",
    })
  }

  item.has_image = true
  await db.write()
  const { image_url: _imageUrl, ...withoutImageUrl } = withImageUrl(item)
  return send(res, 200, withoutImageUrl)
}

// Mesma lógica de `itemImageFilename`, mas para a foto comprovante de um movimento.
function movementImageFilename(id) {
  return `movements-${id}`
}

function mockMovementImageUrl(id, ttlMs) {
  return `http://${HOST}:${PORT}/mock-uploads/${movementImageFilename(id)}?exp=${Date.now() + ttlMs}`
}

/**
 * Injeta `image_url` no item e em cada movimento do histórico — sempre,
 * tenha foto enviada ou não (mesmo comportamento do `pdf_url`).
 */
function withImageUrl(item) {
  if (!item?.id) return item
  return {
    ...item,
    // Itens anteriores ao campo ficam com `0` (sem alerta), como na API real.
    min_amount: item.min_amount ?? 0,
    // Só vira `true` no `POST /itens/:id/image/confirm` — itens antigos do seed começam `false`.
    has_image: item.has_image ?? false,
    image_url: mockItemImageUrl(item.id, DOWNLOAD_TTL_MS),
    movements: (item.movements ?? []).map((movement) => ({
      ...movement,
      has_image: movement.has_image ?? false,
      image_url: mockMovementImageUrl(movement.id, DOWNLOAD_TTL_MS),
    })),
  }
}

// Sem `image_type`/restrição de Content-Type no contrato: a key do item não
// tem extensão, então (ao contrário do `.pdf` fixo das APACs) o `Content-Type`
// da resposta de download precisa vir de algum lugar — gravamos o que o
// cliente mandou no `PUT` num arquivo `.contenttype` ao lado do arquivo.
function contentTypePath(filename) {
  return join(UPLOADS_DIR, `${filename}.contenttype`)
}

function contentTypeForUpload(filename) {
  if (filename.endsWith(".pdf")) return "application/pdf"
  return "application/octet-stream"
}

async function readRawBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return Buffer.concat(chunks)
}

async function uploadMockFile(req, res, filename, searchParams) {
  const exp = Number(searchParams.get("exp"))
  if (!Number.isFinite(exp) || Date.now() > exp) {
    return send(res, 403, { message: "Link de upload expirado." })
  }

  const body = await readRawBody(req)
  await writeFile(join(UPLOADS_DIR, filename), body)
  await writeFile(contentTypePath(filename), req.headers["content-type"] ?? "")

  return send(res, 200, { ok: true })
}

async function downloadMockFile(req, res, filename, searchParams) {
  const exp = Number(searchParams.get("exp"))
  if (!Number.isFinite(exp) || Date.now() > exp) {
    return send(res, 403, { message: "Link de download expirado." })
  }

  const filePath = join(UPLOADS_DIR, filename)
  if (!existsSync(filePath)) {
    return send(res, 404, { message: "Nenhum arquivo enviado ainda." })
  }

  const storedContentType = existsSync(contentTypePath(filename))
    ? (await readFile(contentTypePath(filename), "utf8")).trim()
    : ""

  res.writeHead(200, { ...CORS_HEADERS, "content-type": storedContentType || contentTypeForUpload(filename) })
  createReadStream(filePath).pipe(res)
}

// ---------------------------------------------------------------------------
// Roteador
// ---------------------------------------------------------------------------

function preflight(req, res) {
  res.writeHead(204, {
    ...CORS_HEADERS,
    "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "Content-Type,Authorization,X-Tenant",
  })
  res.end()
}

function routeIndex() {
  return {
    api: "Mock — Secretária de Saúde de São José dos Ramos",
    endpoints: [
      { method: "GET", path: "/auth/tenant", roles: "público" },
      { method: "POST", path: "/auth/login", roles: "público" },
      { method: "GET", path: "/auth/me", roles: "qualquer role autenticada" },
      { method: "PATCH", path: "/profile", roles: "qualquer role autenticada" },
      { method: "POST", path: "/profile/avatar/(upload-url|confirm)", roles: "qualquer role autenticada" },
      { method: "POST", path: "/profile/password", roles: "qualquer role autenticada" },
      { method: "GET", path: "/profile/activity", roles: "qualquer role autenticada" },
      { method: "GET", path: "/auth/admin", roles: ALL_EXCEPT_RECEPCIONISTA.join(", ") },
      { method: "POST", path: "/users", roles: ACCESS.users.join(", ") },
      { method: "GET", path: "/users", roles: ACCESS.users.join(", ") },
      { method: "DELETE", path: "/users/:id", roles: USER_DELETE_ROLES.join(", ") },
      { method: "GET", path: "/users/:id", roles: `${ACCESS.users.join(", ")} (extra do mock)` },
      { method: "POST", path: "/apacs", roles: ACCESS.apacs.join(", ") },
      { method: "GET", path: "/apacs", roles: ACCESS.apacs.join(", ") },
      { method: "GET", path: "/apacs/:id", roles: `${ACCESS.apacs.join(", ")} (extra do mock)` },
      { method: "PATCH", path: "/apacs/:id", roles: ACCESS.apacs.join(", ") },
      { method: "POST", path: "/apacs/:id/pdf/upload-url", roles: ACCESS.apacs.join(", ") },
      { method: "POST", path: "/apacs/:id/pdf/confirm", roles: ACCESS.apacs.join(", ") },
      { method: "POST", path: "/apacs/:id/pdf/download-url", roles: ACCESS.apacs.join(", ") },
      { method: "PUT", path: "/apacs/:id", roles: `${ACCESS.apacs.join(", ")} (extra do mock)` },
      { method: "DELETE", path: "/apacs/:id", roles: OPERATIONAL_ROLES.join(", ") },
      { method: "POST", path: "/itens", roles: ACCESS.itens.join(", ") },
      { method: "GET", path: "/itens", roles: ACCESS.itens.join(", ") },
      { method: "PATCH | DELETE", path: "/itens/:id", roles: ACCESS.itens.join(", ") },
      { method: "POST", path: "/itens/:id/movements", roles: ACCESS.itens.join(", ") },
      { method: "POST", path: "/itens/:id/movements/:movementId/image/upload-url", roles: ACCESS.itens.join(", ") },
      { method: "POST", path: "/itens/:id/movements/:movementId/image/confirm", roles: ACCESS.itens.join(", ") },
      { method: "POST", path: "/itens/:id/image/upload-url", roles: ACCESS.itens.join(", ") },
      { method: "POST", path: "/itens/:id/image/confirm", roles: ACCESS.itens.join(", ") },
      { method: "POST", path: "/documents", roles: ACCESS.documents.join(", ") },
      { method: "GET", path: "/documents", roles: OPERATIONAL_ROLES.join(", ") },
      { method: "PATCH | DELETE", path: "/documents/:id", roles: OPERATIONAL_ROLES.join(", ") },
      { method: "POST", path: "/reports/apacs", roles: ACCESS.reports.join(", ") },
      { method: "GET", path: "/notifications", roles: ACCESS.notifications.join(", ") },
      { method: "GET", path: "/health-agents", roles: ACCESS["health-agents"].join(", ") },
      { method: "GET", path: "/procedures", roles: ACCESS.procedures.join(", ") },
      { method: "GET", path: "/activity-logs", roles: ACCESS["activity-logs"].join(", ") },
      {
        method: "PUT",
        path: "/mock-uploads/:filename?exp=...",
        roles: "nenhuma (imita a presigned URL de upload do R2 devolvida por POST /apacs e POST /itens)",
      },
      {
        method: "GET",
        path: "/mock-uploads/:filename?exp=...",
        roles: "nenhuma (imita a presigned URL de download do R2 devolvida em pdf_url/image_url)",
      },
    ],
  }
}

// ---------------------------------------------------------------------------
// GET /apacs | /documents | /itens | /users — paginado (`{ data, pagination }`)
// ---------------------------------------------------------------------------

/** Valores aceitos em `?status=` por listagem. Em `/users` o parâmetro filtra o `role`. */
const LIST_STATUS = {
  apacs: { field: "status", values: ["PENDENTE", "INSERIDO", "EM_ANALISE", "APROVADO", "CANCELADO", "NEGADO", "ENTREGUE"] },
  documents: { field: "status", values: DOCUMENT_STATUSES },
  itens: { field: "status", values: ["DISPONIVEL", "EMPRESTADO"] },
  users: { field: "role", values: ROLES },
}

const LIST_DECORATOR = { apacs: withApacPdfUrl, documents: withPdfUrl, itens: withImageUrl, users: toPublicUser }

const badRequest = (message) => ({ status: 400, body: { statusCode: 400, error: "Bad Request", message } })

function parseIntParam(searchParams, name, fallback, min, max) {
  const raw = searchParams.get(name)
  if (raw === null) return { value: fallback }
  const value = Number(raw)
  if (!Number.isInteger(value) || value < min || value > max) {
    return { error: badRequest(`querystring/${name} must be >= ${min}${max === Infinity ? "" : ` and <= ${max}`}`) }
  }
  return { value }
}

/**
 * Filtros extras de `GET /apacs`: `priority`, `procedure` e `unit` (códigos exatos) e `startDate`/`endDate` (`YYYY-MM-DD` = dia inteiro no horário de Brasília, ou ISO
 * com hora; cada um vale sozinho). Formato ou ordem inválidos → 400 em português.
 */
function parseApacFilters(searchParams) {
  const priority = searchParams.get("priority")
  if (priority !== null && !PRIORITIES.includes(priority)) {
    return { error: badRequest("querystring/priority must be equal to one of the allowed values") }
  }

  const parseDate = (name, endOfDay) => {
    const raw = searchParams.get(name)
    if (raw === null) return { value: null }
    const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    if (dayOnly) {
      const [year, month, day] = raw.split("-").map(Number)
      const probe = new Date(Date.UTC(year, month - 1, day))
      if (probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
        return { error: { status: 400, body: { error: `"${name}" não é uma data válida.` } } }
      }
      const ms = Date.UTC(year, month - 1, day) + BRT_OFFSET_MS + (endOfDay ? DAY_MS - 1 : 0)
      return { value: ms }
    }
    const ms = /^\d{4}-\d{2}-\d{2}T/.test(raw) ? Date.parse(raw) : Number.NaN
    if (Number.isNaN(ms)) {
      return { error: { status: 400, body: { error: `"${name}" deve estar no formato AAAA-MM-DD.` } } }
    }
    return { value: ms }
  }

  const start = parseDate("startDate", false)
  if (start.error) return start
  const end = parseDate("endDate", true)
  if (end.error) return end
  if (start.value !== null && end.value !== null && start.value > end.value) {
    return { error: { status: 400, body: { error: '"startDate" deve ser anterior ou igual a "endDate".' } } }
  }

  const procedure = searchParams.get("procedure")
  const unit = searchParams.get("unit")

  return {
    matches: (apac) => {
      if (priority !== null && apac.priority !== priority) return false
      if (procedure !== null && apac.procedure !== procedure) return false
      if (unit !== null && apac.unit !== unit) return false
      const created = createdAtMs(apac)
      if (start.value !== null && created < start.value) return false
      if (end.value !== null && created > end.value) return false
      return true
    },
  }
}

/**
 * Filtros de `GET /documents` (comunicado 2026-12-01-filtros-documentos): `type`, `destination` e
 * `startDate`/`endDate` (mesmas regras de `GET /apacs`).
 */
function parseDocumentFilters(searchParams) {
  const type = searchParams.get("type")
  if (type !== null && !DOCUMENT_TYPES.includes(type)) {
    return { error: badRequest("querystring/type must be equal to one of the allowed values") }
  }
  const destination = searchParams.get("destination")
  if (destination !== null && !DOCUMENT_DESTINATIONS.includes(destination)) {
    return { error: badRequest("querystring/destination must be equal to one of the allowed values") }
  }
  const dates = parseApacFilters(searchParams)
  if (dates.error) return dates

  return {
    matches: (document) =>
      (type === null || document.type === type) &&
      (destination === null || document.destination === destination) &&
      dates.matches(document),
  }
}

const createdAtMs = (record) => new Date(record.createdAt ?? record.created_at ?? 0).getTime()

/** Mesmas regras da API real: `page>=1`, `pageSize` 1–100 (padrão 50), `search` por nome, `status` exato. */
function listCollection(res, collection, searchParams) {
  const page = parseIntParam(searchParams, "page", 1, 1, Infinity)
  if (page.error) return sendError(res, page.error)
  const pageSize = parseIntParam(searchParams, "pageSize", 50, 1, 100)
  if (pageSize.error) return sendError(res, pageSize.error)

  const search = searchParams.get("search")
  if (search !== null && search.length > 100) {
    return sendError(res, badRequest("querystring/search must NOT have more than 100 characters"))
  }

  const status = searchParams.get("status")
  const statusRule = LIST_STATUS[collection]
  if (status !== null && !statusRule.values.includes(status)) {
    return sendError(res, badRequest("querystring/status must be equal to one of the allowed values"))
  }

  const extra =
    collection === "apacs"
      ? parseApacFilters(searchParams)
      : collection === "documents"
        ? parseDocumentFilters(searchParams)
        : { matches: () => true }
  if (extra.error) return sendError(res, extra.error)

  // A busca por pessoa ignora acentos; a de itens segue como antes.
  const fold = collection === "itens" ? (value) => String(value).toLowerCase() : foldAccents
  const term = fold(search?.trim() ?? "")
  const filtered = (db.data[collection] ?? [])
    .filter(
      (record) =>
        term === "" ||
        (collection === "documents"
          ? documentMatchesSearch(record, term)
          : fold(record.name ?? "").includes(term))
    )
    .filter((record) => status === null || record[statusRule.field] === status)
    .filter((record) => extra.matches(record))
    .sort((a, b) =>
      collection === "users" ? String(a.name).localeCompare(String(b.name), "pt-BR") : createdAtMs(b) - createdAtMs(a)
    )

  const total = filtered.length
  const start = (page.value - 1) * pageSize.value
  return send(res, 200, {
    data: filtered.slice(start, start + pageSize.value).map(LIST_DECORATOR[collection]),
    pagination: { page: page.value, pageSize: pageSize.value, total, totalPages: Math.ceil(total / pageSize.value) },
  })
}

const server = createServer(async (req, res) => {
  const method = req.method ?? "GET"
  const { pathname } = new URL(req.url ?? "/", `http://${HOST}:${PORT}`)

  res.on("finish", () => {
    console.log(`${method.padEnd(6)} ${res.statusCode}  ${pathname}`)
  })

  if (method === "OPTIONS") return preflight(req, res)

  const segments = pathname.split("/").filter(Boolean)
  if (segments.length === 0) return send(res, 200, routeIndex())

  const [collection, ...rest] = segments

  // Imita o R2: URL própria, sem role nem `Authorization` — só o `exp` na query.
  if (collection === "mock-uploads" && rest.length === 1) {
    const searchParams = new URL(req.url ?? "/", `http://${HOST}:${PORT}`).searchParams
    if (method === "PUT") return uploadMockFile(req, res, rest[0], searchParams)
    if (method === "GET") return downloadMockFile(req, res, rest[0], searchParams)
  }

  if (collection === "auth") return handleAuth(req, res, rest)

  // Perfil do próprio usuário (qualquer cargo): `.docs/att-backend/2026-12-20-perfil-do-usuario.md`.
  if (collection === "profile") {
    const { user, error } = authenticate(req)
    if (error) return sendError(res, error)
    return handleProfile(req, res, rest, user, new URL(req.url ?? "/", `http://${HOST}:${PORT}`).searchParams)
  }

  // Assistente de ajuda (Dona Iquinha): `.docs/att-backend/2026-12-17-assistente-de-ajuda.md`.
  if (collection === "assistant") {
    const { user, error } = authenticate(req)
    if (error) return sendError(res, error)
    return assistant.handle(req, res, rest, user)
  }

  // Vacinação infantil: contrato proposto (`.docs/att-backend/2026-12-16-modulo-vacinacao-infantil.md`).
  if (collection === "vaccination") {
    const { user, error } = authenticate(req)
    if (error) return sendError(res, error)
    return vaccination.handle(req, res, rest, user, new URL(req.url ?? "/", `http://${HOST}:${PORT}`).searchParams)
  }

  // `/itens/:id/movements` é a única rota aninhada — todo o resto continua limitado a `/:collection[/:id]`.
  const isItemMovementsRoute = collection === "itens" && rest.length === 2 && rest[1] === "movements"
  const isApacPdfRoute =
    collection === "apacs" &&
    rest.length === 3 &&
    rest[1] === "pdf" &&
    ["upload-url", "confirm", "download-url"].includes(rest[2])
  const isMovementUploadRoute =
    collection === "itens" && rest.length === 3 && rest[1] === "movements" && rest[2] === "upload-url"
  const isMovementImageRoute =
    collection === "itens" &&
    rest.length === 5 &&
    rest[1] === "movements" &&
    rest[3] === "image" &&
    ["upload-url", "confirm"].includes(rest[4])
  const isItemImageRoute =
    collection === "itens" && rest.length === 3 && rest[1] === "image" && ["upload-url", "confirm"].includes(rest[2])

  // Whitelist: o json-server exporia qualquer chave do db.json como endpoint,
  // inclusive `_credentials`.
  const roles = ACCESS[collection]
  if (!roles || (rest.length > 1 && !isItemMovementsRoute && !isMovementUploadRoute && !isMovementImageRoute && !isApacPdfRoute && !isItemImageRoute))
    return send(res, 404, { message: "Rota não encontrada." })

  const { user, error } = authenticate(req)
  if (error) return sendError(res, error)

  const denied = authorize(user, rolesFor(collection, method, rest)).error
  if (denied) return sendError(res, denied)

  if (isApacPdfRoute) {
    if (method !== "POST") return send(res, 404, { message: "Rota não encontrada." })
    return handleApacPdf(res, rest[0], rest[2], user)
  }

  if (isItemImageRoute) {
    if (method !== "POST") return send(res, 404, { message: "Rota não encontrada." })
    return handleItemImage(res, rest[0], rest[2])
  }

  if (isMovementImageRoute) {
    if (method !== "POST") return send(res, 404, { message: "Rota não encontrada." })
    return handleMovementImage(res, rest[0], rest[2], rest[4], user)
  }

  if (method === "POST" && isMovementUploadRoute) return requestMovementUploadUrl(res, rest[0])
  if (method === "POST" && isItemMovementsRoute) {
    return createItemMovement(req, res, rest[0], user)
  }

  if (method === "POST" && rest.length === 0) {
    if (collection === "users") return createUser(req, res, user)
    if (collection === "apacs") return createApac(req, res)
    if (collection === "itens") return createItem(req, res, user)
    if (collection === "documents") return createDocument(req, res)
  }

  // `notifications` também não: só `GET /notifications`, sem id nem query.
  if (collection === "activity-logs") {
    if (method === "GET" && rest.length === 0) {
      return listActivityLogs(res, new URL(req.url ?? "/", `http://${HOST}:${PORT}`).searchParams)
    }
    return send(res, 404, { message: "Rota não encontrada." })
  }

  if (collection === "health-agents" && method !== "GET") {
    const valid = method === "POST" ? rest.length === 0 : ["PATCH", "DELETE"].includes(method) && rest.length === 1
    if (valid) return writeHealthAgent(req, res, method, rest[0])
    return send(res, 404, { message: "Rota não encontrada." })
  }

  if (collection === "health-agents" || collection === "health-units" || collection === "procedures") {
    if (method === "GET" && rest.length === 0) {
      return listCatalog(res, collection, new URL(req.url ?? "/", `http://${HOST}:${PORT}`).searchParams)
    }
    return send(res, 404, { message: "Rota não encontrada." })
  }

  if (collection === "notifications") {
    if (method === "GET" && rest.length === 0) return getNotifications(res, user)
    return send(res, 404, { message: "Rota não encontrada." })
  }

  // `reports` não é coleção do json-server: só `POST /reports/apacs` existe.
  if (collection === "reports") {
    if (method === "POST" && rest.length === 1 && rest[0] === "apacs") return reportApacs(req, res, user)
    return send(res, 404, { message: "Rota não encontrada." })
  }

  if (method === "PATCH" && collection === "itens" && rest.length === 1) {
    return updateItem(req, res, rest[0])
  }

  if (method === "PATCH" && collection === "documents" && rest.length === 1) {
    return updateDocument(req, res, rest[0])
  }

  if (method === "DELETE" && collection === "users" && rest.length === 1) {
    return deleteUser(res, rest[0], user)
  }

  if (method === "DELETE" && collection === "documents" && rest.length === 1) {
    return deleteDocument(res, rest[0])
  }

  // Listagens paginadas, como na API real — não vão para o json-server (que
  // devolveria um array e aceitaria `_sort`, `_page` etc., que a API não tem).
  if (method === "GET" && rest.length === 0) {
    return listCollection(res, collection, new URL(req.url ?? "/", `http://${HOST}:${PORT}`).searchParams)
  }

  // `pdf_url`/`image_url` são gerados sob demanda a cada GET, como na API real.
  // GET por id é extra do mock (a API real não tem).
  if (method === "GET" && collection === "apacs") {
    const searchParams = new URL(req.url ?? "/", `http://${HOST}:${PORT}`).searchParams
    if (rest.length === 1 && searchParams.size === 0) {
      const found = db.data.apacs.find((item) => item.id === rest[0])
      if (!found) return send(res, 404, { message: "APAC não encontrada." })
      return send(res, 200, withApacPdfUrl(found))
    }
  }

  if (method === "GET" && collection === "itens") {
    const searchParams = new URL(req.url ?? "/", `http://${HOST}:${PORT}`).searchParams
    if (rest.length === 1 && searchParams.size === 0) {
      const found = db.data.itens.find((item) => item.id === rest[0])
      if (!found) return send(res, 404, { message: "Item não encontrado." })
      return send(res, 200, withImageUrl(found))
    }
  }

  // Listagem, busca por id e mutações vão para o json-server. O corpo da
  // requisição chega intacto — nada acima leu o stream.
  return jsonServer.attach(req, res)
})

server.listen(PORT, HOST, () => {
  const base = `http://${HOST}:${PORT}`

  console.log(`\n  API mockada em ${base}`)
  console.log(`  Banco: mock/db.json (recrie com "pnpm api:mock --reset")\n`)
  console.log("  Credenciais:")

  for (const credential of db.data._credentials) {
    const user = db.data.users.find((item) => item.id === credential.user_id)
    console.log(`    ${(user?.role ?? "?").padEnd(14)} cpf ${credential.cpf}  senha ${credential.password}`)
  }

  console.log(`\n  Rotas em ${base}/\n`)
})
