/**
 * Mock do módulo de vacinação infantil (`/vaccination/*`).
 *
 * Segue o CONTRATO PROPOSTO em `.docs/att-backend/2026-12-16-modulo-vacinacao-infantil.md` (respostas
 * em camelCase, corpos em snake_case): a API real só tem a fase 1 (banco) — as rotas ainda não existem.
 * Existe para a UI poder ser testada de ponta a ponta. Quando a API publicar cada fase, confira os
 * campos contra o comunicado dela, não contra este arquivo.
 */

import { randomUUID } from "node:crypto"

const VACCINATION_ROLES = ["DEV", "DIRETOR", "SECRETARIO", "COORDENADOR", "MEDICO", "ENFERMEIRO"]
const CORRECT_ROLES = ["DEV", "DIRETOR", "SECRETARIO", "COORDENADOR"]

/** Calendário PNI (rascunho do comunicado): 28 doses de 0 a 15 meses. `c: false` = não conta para concluir. */
const CALENDAR = [
  [0, "BCG", "BCG", "Dose única"],
  [0, "HEPATITE_B", "Hepatite B", "Dose única"],
  [2, "PENTA", "Penta", "1ª dose"],
  [2, "VIP", "VIP", "1ª dose"],
  [2, "ROTAVIRUS", "Rotavírus", "1ª dose"],
  [2, "PNEUMO_10V", "Pneumocócica 10v", "1ª dose"],
  [3, "MENINGO_C", "Meningocócica C", "1ª dose"],
  [4, "PENTA", "Penta", "2ª dose"],
  [4, "VIP", "VIP", "2ª dose"],
  [4, "ROTAVIRUS", "Rotavírus", "2ª dose"],
  [4, "PNEUMO_10V", "Pneumocócica 10v", "2ª dose"],
  [5, "MENINGO_C", "Meningocócica C", "2ª dose"],
  [6, "PENTA", "Penta", "3ª dose"],
  [6, "VIP", "VIP", "3ª dose"],
  [6, "COVID_19", "Covid-19", "1ª dose", false],
  [6, "INFLUENZA", "Influenza", "1ª dose", false],
  [7, "COVID_19", "Covid-19", "2ª dose", false],
  [7, "INFLUENZA", "Influenza", "2ª dose", false],
  [9, "FEBRE_AMARELA", "Febre amarela", "Dose única"],
  [9, "COVID_19", "Covid-19", "3ª dose", false],
  [12, "PNEUMO_10V", "Pneumocócica 10v", "Reforço"],
  [12, "MENINGO_ACWY", "Meningocócica ACWY", "Reforço"],
  [12, "TRIPLICE_VIRAL", "Tríplice viral", "1ª dose"],
  [15, "TRIPLICE_VIRAL", "Tríplice viral", "2ª dose"],
  [15, "HEPATITE_A", "Hepatite A", "Dose única"],
  [15, "DTP", "DTP", "1º reforço"],
  [15, "VIP", "VIP", "Reforço"],
  [15, "VARICELA", "Varicela", "1ª dose"],
]

// ---------------------------------------------------------------------------
// Datas (`YYYY-MM-DD`, fuso de Fortaleza)
// ---------------------------------------------------------------------------

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date())

function addDays(day, amount) {
  const [y, m, d] = day.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d + amount)).toISOString().slice(0, 10)
}

function addMonths(day, amount) {
  const [y, m, d] = day.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1 + amount, 1))
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
  date.setUTCDate(Math.min(d, last))
  return date.toISOString().slice(0, 10)
}

function completedMonths(birthDate, at = today()) {
  const [by, bm, bd] = birthDate.split("-").map(Number)
  const [ay, am, ad] = at.split("-").map(Number)
  return Math.max((ay - by) * 12 + (am - bm) - (ad < bd ? 1 : 0), 0)
}

// ---------------------------------------------------------------------------
// Validações
// ---------------------------------------------------------------------------

function isValidCpf(value) {
  const digits = String(value).replace(/\D/g, "")
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false
  const check = (length) => {
    let sum = 0
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i)
    const rest = (sum * 10) % 11
    return rest === 10 ? 0 : rest
  }
  return check(9) === Number(digits[9]) && check(10) === Number(digits[10])
}

const stripAccents = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")

const normalize = (text) =>
  String(text)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()

const isDay = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)

// ---------------------------------------------------------------------------

export function createVaccination({ db, send, readJsonBody }) {
  db.data.vaccination ??= { children: [], doses: [], history: [], notes: [], professionals: [] }
  const store = db.data.vaccination

  const userName = (userId) => db.data.users.find((user) => user.id === userId)?.name ?? null

  function situationOf(dose) {
    if (dose.appliedAt) return "APLICADA"
    if (!dose.scheduledDate) return "AGUARDANDO_AGENDAMENTO"
    return dose.scheduledDate < today() ? "ATRASADA" : "PENDENTE"
  }

  function ageWindowWarning(dose, child) {
    if (!dose.appliedAt) return null
    if (dose.appliedAt < addDays(dose.recommendedDate, -31)) return "ANTES_DA_JANELA"
    // Rotavírus: só até 7 meses (regra de exemplo do PNI).
    if (dose.vaccineCode === "ROTAVIRUS" && completedMonths(child.birthDate, dose.appliedAt.slice(0, 10)) > 7) {
      return "DEPOIS_DA_JANELA"
    }
    return null
  }

  function professionalOf(dose) {
    if (!dose.professionalId) return null
    const professional = store.professionals.find((entry) => entry.id === dose.professionalId)
    return professional ? { id: professional.id, name: professional.name } : null
  }

  function toDose(dose, child) {
    return {
      id: dose.id,
      vaccine: { code: dose.vaccineCode, name: dose.vaccineName },
      doseLabel: dose.doseLabel,
      recommendedAgeMonths: dose.recommendedAgeMonths,
      recommendedDate: addMonths(child.birthDate, dose.recommendedAgeMonths),
      scheduledDate: dose.scheduledDate ?? null,
      scheduledTime: dose.scheduledTime ?? null,
      appliedAt: dose.appliedAt ?? null,
      professional: professionalOf(dose),
      situation: situationOf(dose),
      countsForCompletion: dose.countsForCompletion,
      notes: dose.notes ?? null,
      ageWindowWarning: ageWindowWarning({ ...dose, recommendedDate: addMonths(child.birthDate, dose.recommendedAgeMonths) }, child),
    }
  }

  const dosesOf = (child) => store.doses.filter((dose) => dose.childId === child.id)

  /** Todas as doses obrigatórias aplicadas e a criança ainda não concluída. */
  function conclusionPending(child) {
    if (child.status !== "EM_ACOMPANHAMENTO") return false
    const required = dosesOf(child).filter((dose) => dose.countsForCompletion)
    return required.length > 0 && required.every((dose) => dose.appliedAt)
  }

  function toChild(child) {
    const doses = dosesOf(child)
    const firstApplied = doses
      .filter((dose) => dose.appliedAt)
      .map((dose) => dose.appliedAt.slice(0, 10))
      .sort()[0]
    return {
      id: child.id,
      name: child.name,
      birthDate: child.birthDate,
      ...(child.cpf ? { cpf: child.cpf } : {}),
      ...(child.cns ? { cns: child.cns } : {}),
      guardianName: child.guardianName,
      guardianPhone: child.guardianPhone,
      hasAllergy: child.hasAllergy,
      allergyDescription: child.hasAllergy ? child.allergyDescription : null,
      notes: child.notes ?? null,
      status: child.status,
      startedAt: firstApplied ?? null,
      concludedAt: child.concludedAt ?? null,
      statusReason: child.statusReason ?? null,
      ageExceeded: completedMonths(child.birthDate) > 24,
      conclusionPending: conclusionPending(child),
    }
  }

  function nextDoseOf(child) {
    const open = dosesOf(child).filter((dose) => !dose.appliedAt)
    if (open.length === 0) return null
    const scheduled = open.filter((dose) => dose.scheduledDate).sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
    const next = scheduled[0] ?? open.sort((a, b) => a.recommendedAgeMonths - b.recommendedAgeMonths)[0]
    return { id: next.id, vaccine: next.vaccineName, scheduledDate: next.scheduledDate ?? null, situation: situationOf(next) }
  }

  function ageLabel(birthDate) {
    const months = completedMonths(birthDate)
    if (months < 12) return months === 1 ? "1 mês" : `${months} meses`
    const years = Math.floor(months / 12)
    const rest = months % 12
    const base = years === 1 ? "1 ano" : `${years} anos`
    return rest === 0 ? base : `${base} e ${rest === 1 ? "1 mês" : `${rest} meses`}`
  }

  function indicators(child) {
    const doses = dosesOf(child)
    const count = (situation) => doses.filter((dose) => situationOf(dose) === situation).length
    const applied = count("APLICADA")
    return {
      total: doses.length,
      aplicadas: applied,
      pendentes: count("PENDENTE"),
      atrasadas: count("ATRASADA"),
      aguardandoAgendamento: count("AGUARDANDO_AGENDAMENTO"),
      progressPercent: doses.length === 0 ? 0 : Math.round((applied / doses.length) * 1000) / 10,
    }
  }

  function addHistory(dose, action, user, extra = {}) {
    store.history.push({
      id: randomUUID(),
      doseId: dose.id,
      action,
      createdAt: new Date().toISOString(),
      userName: user ? userName(user.id) : null,
      scheduledDate: dose.scheduledDate ?? null,
      scheduledTime: dose.scheduledTime ?? null,
      appliedAt: dose.appliedAt ?? null,
      professionalName: professionalOf(dose)?.name ?? null,
      reason: null,
      ...extra,
    })
  }

  function generateDoses(child) {
    for (const [months, code, name, label, counts = true] of CALENDAR) {
      store.doses.push({
        id: randomUUID(),
        childId: child.id,
        vaccineCode: code,
        vaccineName: name,
        doseLabel: label,
        recommendedAgeMonths: months,
        countsForCompletion: counts,
        scheduledDate: null,
        scheduledTime: null,
        appliedAt: null,
        professionalId: null,
        notes: null,
      })
    }
  }

  // ------------------------------------------------------------------ crianças

  function paginate(list, params) {
    const pageSize = Math.min(Math.max(Number.parseInt(params.get("pageSize") ?? "50", 10) || 50, 1), 100)
    const page = Math.max(Number.parseInt(params.get("page") ?? "1", 10) || 1, 1)
    const total = list.length
    return {
      data: list.slice((page - 1) * pageSize, page * pageSize),
      pagination: { page, pageSize, total, totalPages: Math.max(Math.ceil(total / pageSize), 1) },
    }
  }

  function listChildren(res, params) {
    const status = params.get("status") ?? "EM_ACOMPANHAMENTO"
    const search = normalize(params.get("search") ?? "")
    const situation = params.get("situation")
    const nextFrom = params.get("nextFrom")
    const nextTo = params.get("nextTo")

    const [minAge, maxAge] = ["minAgeMonths", "maxAgeMonths"].map((name) =>
      params.has(name) ? Number(params.get(name) || Number.NaN) : null
    )
    if ([minAge, maxAge].some((age) => age !== null && !(Number.isInteger(age) && age >= 0 && age <= 24))) {
      return send(res, 400, { message: "querystring/minAgeMonths e maxAgeMonths devem ser inteiros de 0 a 24" })
    }
    if (minAge !== null && maxAge !== null && minAge > maxAge) {
      return send(res, 400, { message: '"minAgeMonths" deve ser menor ou igual a "maxAgeMonths".' })
    }

    const items = store.children
      .filter((child) => child.status === status)
      .filter((child) => {
        const months = completedMonths(child.birthDate)
        return (minAge === null || months >= minAge) && (maxAge === null || months <= maxAge)
      })
      .filter((child) => {
        if (search === "") return true
        const digits = search.replace(/\D/g, "")
        return (
          normalize(child.name).includes(search) ||
          normalize(child.guardianName).includes(search) ||
          (digits !== "" && (child.cpf === digits || child.cns === digits))
        )
      })
      .map((child) => ({ ...toChild(child), ageLabel: ageLabel(child.birthDate), nextDose: nextDoseOf(child) }))
      .filter((item) => situation === null || item.nextDose?.situation === situation)
      .filter((item) => nextFrom === null || (item.nextDose?.scheduledDate ?? "") >= nextFrom)
      .filter((item) => nextTo === null || (item.nextDose?.scheduledDate && item.nextDose.scheduledDate <= nextTo))
      .sort((a, b) => a.name.localeCompare(b.name))

    return send(res, 200, paginate(items, params))
  }

  function childDetail(res, child) {
    return send(res, 200, {
      child: toChild(child),
      doses: dosesOf(child)
        .sort((a, b) => a.recommendedAgeMonths - b.recommendedAgeMonths)
        .map((dose) => toDose(dose, child)),
      indicators: indicators(child),
      outsidePlanNotes: store.notes
        .filter((note) => note.childId === child.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(({ id, text, userName: author, createdAt }) => ({ id, text, userName: author, createdAt })),
    })
  }

  /** Valida o corpo de `POST`/`PATCH /children`. Devolve a mensagem do `400` ou `null`. */
  function validateChild(body, { creating }) {
    if (creating || body.name !== undefined) {
      if (typeof body.name !== "string" || body.name.trim() === "") return "name é obrigatório."
    }
    if (creating || body.guardian_name !== undefined) {
      if (typeof body.guardian_name !== "string" || body.guardian_name.trim() === "") return "guardian_name é obrigatório."
    }
    if (creating || body.guardian_phone !== undefined) {
      if (typeof body.guardian_phone !== "string" || body.guardian_phone.trim() === "") return "guardian_phone é obrigatório."
    }
    if (creating || body.birth_date !== undefined) {
      if (!isDay(body.birth_date)) return "birth_date deve estar no formato YYYY-MM-DD."
      if (body.birth_date > today()) return "A data de nascimento não pode ser futura."
      if (creating && completedMonths(body.birth_date) > 24) {
        return "Criança com mais de 24 meses não pode ser cadastrada neste módulo."
      }
    }
    if (creating || body.has_allergy !== undefined) {
      if (typeof body.has_allergy !== "boolean") return "has_allergy é obrigatório."
      if (body.has_allergy && !String(body.allergy_description ?? "").trim()) {
        return "allergy_description é obrigatório quando has_allergy é true."
      }
    }
    return null
  }

  async function createChild(req, res, user) {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })

    const invalid = validateChild(body, { creating: true })
    if (invalid) return send(res, 400, { message: invalid })

    const cpf = body.cpf ? String(body.cpf).replace(/\D/g, "") : null
    const cns = body.cns ? String(body.cns).replace(/\D/g, "") : null
    if (cpf !== null && !isValidCpf(cpf)) return send(res, 400, { message: "CPF inválido." })
    if (cns !== null && cns.length !== 15) return send(res, 400, { message: "CNS deve ter 15 dígitos." })
    if ((cpf && store.children.some((child) => child.cpf === cpf)) || (cns && store.children.some((child) => child.cns === cns))) {
      return send(res, 409, { message: "Já existe uma criança com este CPF ou CNS neste município." })
    }

    const child = {
      id: randomUUID(),
      name: stripAccents(body.name.trim().toUpperCase()),
      birthDate: body.birth_date,
      cpf,
      cns,
      guardianName: stripAccents(body.guardian_name.trim().toUpperCase()),
      guardianPhone: String(body.guardian_phone).replace(/\D/g, ""),
      hasAllergy: body.has_allergy,
      allergyDescription: body.has_allergy ? String(body.allergy_description).trim() : null,
      notes: body.notes ? String(body.notes).trim() : null,
      status: "EM_ACOMPANHAMENTO",
      concludedAt: null,
      statusReason: null,
      createdBy: user.id,
    }
    store.children.push(child)
    generateDoses(child)
    await db.write()
    return send(res, 201, toChild(child))
  }

  async function updateChild(req, res, child) {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })

    const invalid = validateChild({ ...toBodyShape(child), ...body }, { creating: false })
    if (invalid) return send(res, 400, { message: invalid })

    if (body.name !== undefined) child.name = stripAccents(body.name.trim().toUpperCase())
    if (body.birth_date !== undefined) child.birthDate = body.birth_date
    if (body.guardian_name !== undefined) child.guardianName = stripAccents(body.guardian_name.trim().toUpperCase())
    if (body.guardian_phone !== undefined) child.guardianPhone = String(body.guardian_phone).replace(/\D/g, "")
    if (body.has_allergy !== undefined) {
      child.hasAllergy = body.has_allergy
      child.allergyDescription = body.has_allergy ? String(body.allergy_description).trim() : null
    }
    if (body.notes !== undefined) child.notes = body.notes ? String(body.notes).trim() : null
    await db.write()
    return send(res, 200, toChild(child))
  }

  const toBodyShape = (child) => ({
    has_allergy: child.hasAllergy,
    allergy_description: child.allergyDescription,
  })

  async function setChildStatus(req, res, child, action) {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })
    const reason = String(body.reason ?? "").trim()
    if (reason === "") return send(res, 400, { message: "reason é obrigatório." })

    if (action === "deactivate") {
      if (child.status === "INATIVO") return send(res, 409, { message: "A criança já está inativa." })
      child.status = "INATIVO"
    } else {
      if (child.status === "EM_ACOMPANHAMENTO") return send(res, 409, { message: "A criança já está em acompanhamento." })
      child.status = "EM_ACOMPANHAMENTO"
      child.concludedAt = null
    }
    child.statusReason = reason
    await db.write()
    return send(res, 200, toChild(child))
  }

  async function concludeChild(req, res, child) {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })
    if (child.status === "CONCLUIDO") return send(res, 409, { message: "O acompanhamento já está concluído." })
    if (!conclusionPending(child)) {
      return send(res, 409, { message: "Ainda há dose obrigatória sem aplicação." })
    }
    child.status = "CONCLUIDO"
    child.concludedAt = new Date().toISOString()
    child.statusReason = body.notes ? String(body.notes).trim() : null
    await db.write()
    return send(res, 200, toChild(child))
  }

  async function addNote(req, res, child, user) {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })
    const text = String(body.text ?? "").trim()
    if (text === "") return send(res, 400, { message: "text é obrigatório." })
    if (text.length > 1000) return send(res, 400, { message: "text aceita no máximo 1000 caracteres." })
    const note = { id: randomUUID(), childId: child.id, text, userName: userName(user.id) ?? "Usuário", createdAt: new Date().toISOString() }
    store.notes.push(note)
    await db.write()
    return send(res, 201, { id: note.id, text, userName: note.userName, createdAt: note.createdAt })
  }

  // --------------------------------------------------------------------- doses

  const mutationResult = (dose) => {
    const child = store.children.find((entry) => entry.id === dose.childId)
    return { dose: toDose(dose, child), conclusionPending: conclusionPending(child) }
  }

  async function scheduleDose(req, res, dose, user) {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })
    if (dose.appliedAt) return send(res, 409, { message: "Dose já aplicada não pode ser agendada." })
    if (!isDay(body.scheduled_date)) return send(res, 400, { message: "scheduled_date deve estar no formato YYYY-MM-DD." })
    if (body.scheduled_date < today()) return send(res, 400, { message: "A data do agendamento não pode ser passada." })
    if (body.scheduled_time != null && !/^\d{2}:\d{2}$/.test(body.scheduled_time)) {
      return send(res, 400, { message: "scheduled_time deve estar no formato HH:mm." })
    }

    const rescheduling = Boolean(dose.scheduledDate)
    dose.scheduledDate = body.scheduled_date
    dose.scheduledTime = body.scheduled_time ?? null
    addHistory(dose, rescheduling ? "REAGENDADA" : "AGENDADA", user)
    await db.write()
    return send(res, 200, mutationResult(dose))
  }

  async function cancelSchedule(res, dose, user) {
    if (dose.appliedAt) return send(res, 409, { message: "Dose já aplicada não tem agendamento." })
    if (!dose.scheduledDate) return send(res, 409, { message: "A dose não está agendada." })
    dose.scheduledDate = null
    dose.scheduledTime = null
    addHistory(dose, "AGENDAMENTO_CANCELADO", user)
    await db.write()
    return send(res, 200, mutationResult(dose))
  }

  function validateApplication(body, child) {
    if (!isDay(body.applied_at)) return "applied_at deve estar no formato YYYY-MM-DD."
    if (body.applied_at > today()) return "A data da aplicação não pode ser futura."
    if (body.applied_at < child.birthDate) return "A data da aplicação não pode ser anterior ao nascimento."
    const professional = store.professionals.find((entry) => entry.id === body.professional_id)
    if (!professional || !professional.active) return "professional_id deve ser um profissional ativo do município."
    return null
  }

  async function applyDose(req, res, dose, user) {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })
    if (dose.appliedAt) return send(res, 409, { message: "Esta dose já foi aplicada." })
    const child = store.children.find((entry) => entry.id === dose.childId)
    if (child.status !== "EM_ACOMPANHAMENTO") return send(res, 409, { message: "A criança não está em acompanhamento." })
    const invalid = validateApplication(body, child)
    if (invalid) return send(res, 400, { message: invalid })

    dose.appliedAt = body.applied_at
    dose.professionalId = body.professional_id
    dose.notes = body.notes ? String(body.notes).trim() : null
    addHistory(dose, "APLICADA", user)
    await db.write()
    return send(res, 200, mutationResult(dose))
  }

  async function correctApplication(req, res, dose, user) {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })
    if (!CORRECT_ROLES.includes(user.role)) return send(res, 403, { message: "Acesso negado. Privilégios insuficientes." })
    if (!dose.appliedAt) return send(res, 409, { message: "A dose ainda não foi aplicada." })
    const reason = String(body.reason ?? "").trim()
    if (reason === "") return send(res, 400, { message: "reason é obrigatório." })
    const child = store.children.find((entry) => entry.id === dose.childId)
    const invalid = validateApplication(
      { applied_at: body.applied_at ?? dose.appliedAt, professional_id: body.professional_id ?? dose.professionalId },
      child
    )
    if (invalid) return send(res, 400, { message: invalid })

    if (body.applied_at !== undefined) dose.appliedAt = body.applied_at
    if (body.professional_id !== undefined) dose.professionalId = body.professional_id
    if (body.notes !== undefined) dose.notes = body.notes ? String(body.notes).trim() : null
    addHistory(dose, "APLICACAO_CORRIGIDA", user, { reason })
    await db.write()
    return send(res, 200, mutationResult(dose))
  }

  function doseHistory(res, dose) {
    return send(
      res,
      200,
      store.history.filter((entry) => entry.doseId === dose.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    )
  }

  // ------------------------------------------------------------- profissionais

  function listProfessionals(res, params) {
    const search = normalize(params.get("search") ?? "")
    const active = params.get("active")
    const items = store.professionals
      .filter((professional) => search === "" || normalize(professional.name).includes(search))
      .filter((professional) => active === null || String(professional.active) === active)
      .sort((a, b) => a.name.localeCompare(b.name))
    return send(res, 200, paginate(items, params))
  }

  async function createProfessional(req, res) {
    const body = await readJsonBody(req)
    const name = stripAccents(String(body?.name ?? "").trim())
    if (name === "") return send(res, 400, { message: "name é obrigatório." })
    if (store.professionals.some((entry) => normalize(entry.name) === normalize(name))) {
      return send(res, 409, { message: "Já existe um profissional com este nome." })
    }
    const professional = { id: randomUUID(), name, active: true }
    store.professionals.push(professional)
    await db.write()
    return send(res, 201, professional)
  }

  async function updateProfessional(req, res, professional) {
    const body = await readJsonBody(req)
    if (!body) return send(res, 400, { message: "Corpo da requisição deve ser um objeto JSON." })
    if (body.name !== undefined) {
      const name = stripAccents(String(body.name).trim())
      if (name === "") return send(res, 400, { message: "name não pode ficar vazio." })
      if (store.professionals.some((entry) => entry.id !== professional.id && normalize(entry.name) === normalize(name))) {
        return send(res, 409, { message: "Já existe um profissional com este nome." })
      }
      professional.name = name
    }
    if (body.active !== undefined) professional.active = Boolean(body.active)
    await db.write()
    return send(res, 200, professional)
  }

  // -------------------------------------------------------------------- agenda

  function agenda(res, params) {
    const from = params.get("from")
    const to = params.get("to")
    if (!isDay(from) || !isDay(to)) return send(res, 400, { message: "from e to são obrigatórios (YYYY-MM-DD)." })
    if (to < from || (Date.parse(to) - Date.parse(from)) / 86_400_000 > 366) {
      return send(res, 400, { message: "O período deve ter no máximo 366 dias." })
    }
    const professionalId = params.get("professionalId")
    const childId = params.get("childId")
    const situation = params.get("situation")

    const items = store.doses
      .filter((dose) => dose.scheduledDate && dose.scheduledDate >= from && dose.scheduledDate <= to)
      .filter((dose) => childId === null || dose.childId === childId)
      .filter((dose) => professionalId === null || dose.professionalId === professionalId)
      .filter((dose) => situation === null || situationOf(dose) === situation)
      .map((dose) => {
        const child = store.children.find((entry) => entry.id === dose.childId)
        return { dose, child }
      })
      .filter(({ child }) => child.status === "EM_ACOMPANHAMENTO")
      .sort(
        (a, b) =>
          a.dose.scheduledDate.localeCompare(b.dose.scheduledDate) ||
          (a.dose.scheduledTime ?? "99:99").localeCompare(b.dose.scheduledTime ?? "99:99")
      )
      .map(({ dose, child }) => ({
        doseId: dose.id,
        childId: child.id,
        childName: child.name,
        vaccine: dose.vaccineName,
        doseLabel: dose.doseLabel,
        scheduledDate: dose.scheduledDate,
        scheduledTime: dose.scheduledTime ?? null,
        situation: situationOf(dose),
        professional: professionalOf(dose),
      }))

    return send(res, 200, { data: items })
  }

  // ---------------------------------------------------------------------- seed

  function seed() {
    if (store.children.length > 0 || store.professionals.length > 0) return false

    const professionals = ["MARIA SANTOS", "JOÃO SILVA", "ANA PAULA REIS"].map((name) => ({ id: randomUUID(), name, active: true }))
    professionals.push({ id: randomUUID(), name: "CARLOS ANTIGO (DESLIGADO)", active: false })
    store.professionals.push(...professionals)

    const now = today()
    const add = (data, months, extraDays = 0) => {
      const child = {
        id: randomUUID(),
        cpf: null,
        cns: null,
        notes: null,
        hasAllergy: false,
        allergyDescription: null,
        status: "EM_ACOMPANHAMENTO",
        concludedAt: null,
        statusReason: null,
        ...data,
        birthDate: addDays(addMonths(now, -months), -extraDays),
      }
      store.children.push(child)
      generateDoses(child)
      return child
    }

    /** Aplica o que já passou da idade e agenda o que está na vez (passado, hoje e futuro). */
    const progress = (child, months, { schedule = true } = {}) => {
      let pick = 0
      for (const dose of dosesOf(child).sort((a, b) => a.recommendedAgeMonths - b.recommendedAgeMonths)) {
        const recommended = addMonths(child.birthDate, dose.recommendedAgeMonths)
        if (dose.recommendedAgeMonths < months - 1 || (dose.recommendedAgeMonths < months && pick++ % 2 === 0)) {
          dose.appliedAt = addDays(recommended, 1) > now ? now : addDays(recommended, 1)
          dose.professionalId = professionals[pick % 3].id
        } else if (schedule && dose.recommendedAgeMonths <= months + 1) {
          const offsets = [-4, 0, 3, null]
          const offset = offsets[pick++ % offsets.length]
          if (offset !== null) {
            dose.scheduledDate = addDays(now, offset)
            dose.scheduledTime = offset === 0 ? "09:30" : null
          }
        }
      }
    }

    progress(add({ name: "ANA CLARA SOUZA", guardianName: "MARIA SOUZA", guardianPhone: "83999990000", cns: "898001234567890", hasAllergy: true, allergyDescription: "Alergia a proteína do leite de vaca" }, 5), 5)
    progress(add({ name: "BENÍCIO ALMEIDA", guardianName: "JULIANA ALMEIDA", guardianPhone: "83988887777" }, 3, 10), 3)
    progress(add({ name: "CECÍLIA FERNANDES", guardianName: "PATRÍCIA FERNANDES", guardianPhone: "83977776666", cpf: "52998224725", notes: "Mãe prefere atendimento pela manhã." }, 9), 9)
    progress(add({ name: "DAVI LUCCA PEREIRA", guardianName: "RAFAELA PEREIRA", guardianPhone: "83966665555" }, 1), 1)
    progress(add({ name: "ELOÁ MARTINS", guardianName: "CAMILA MARTINS", guardianPhone: "83955554444", hasAllergy: true, allergyDescription: "Alergia a ovo (atenção na Febre amarela)" }, 12), 12)
    add({ name: "FRANCISCO NETO", guardianName: "LUCIANA NETO", guardianPhone: "83944443333" }, 0, 3)

    // Todas as doses obrigatórias aplicadas, ainda sem concluir → aviso de conclusão.
    const almost = add({ name: "GAEL RODRIGUES", guardianName: "FERNANDA RODRIGUES", guardianPhone: "83933332222" }, 16)
    for (const dose of dosesOf(almost)) {
      if (dose.countsForCompletion) {
        dose.appliedAt = addDays(addMonths(almost.birthDate, dose.recommendedAgeMonths), 2)
        dose.professionalId = professionals[0].id
      } else {
        dose.scheduledDate = addDays(now, 5)
      }
    }

    const done = add({ name: "HELENA CAMPOS", guardianName: "BRUNA CAMPOS", guardianPhone: "83922221111" }, 18)
    for (const dose of dosesOf(done)) {
      dose.appliedAt = addDays(addMonths(done.birthDate, dose.recommendedAgeMonths), 1)
      dose.professionalId = professionals[1].id
    }
    done.status = "CONCLUIDO"
    done.concludedAt = new Date().toISOString()
    done.statusReason = "Acompanhamento concluído."

    const inactive = add({ name: "IGOR TEIXEIRA", guardianName: "SANDRA TEIXEIRA", guardianPhone: "83911110000" }, 4)
    inactive.status = "INATIVO"
    inactive.statusReason = "Família mudou de município."

    return true
  }

  // ------------------------------------------------------------------- roteador

  /**
   * `rest` = segmentos depois de `/vaccination`. Perfis fora de `VACCINATION_ROLES` recebem `403`.
   */
  async function handle(req, res, rest, user, params) {
    if (!VACCINATION_ROLES.includes(user.role)) {
      return send(res, 403, { message: "Acesso negado. Privilégios insuficientes." })
    }
    const method = req.method ?? "GET"
    const [area, id, action] = rest

    if (area === "children") {
      if (rest.length === 1 && method === "GET") return listChildren(res, params)
      if (rest.length === 1 && method === "POST") return createChild(req, res, user)
      const child = store.children.find((entry) => entry.id === id)
      if (id !== undefined && !child) return send(res, 404, { message: "Criança não encontrada." })
      if (rest.length === 2 && method === "GET") return childDetail(res, child)
      if (rest.length === 2 && method === "PATCH") return updateChild(req, res, child)
      if (rest.length === 3 && method === "POST" && (action === "deactivate" || action === "reactivate")) {
        return setChildStatus(req, res, child, action)
      }
      if (rest.length === 3 && method === "POST" && action === "conclude") return concludeChild(req, res, child)
      if (rest.length === 3 && action === "outside-plan-notes") {
        if (method === "POST") return addNote(req, res, child, user)
        if (method === "GET") {
          return send(
            res,
            200,
            store.notes.filter((note) => note.childId === child.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          )
        }
      }
    }

    if (area === "doses" && id !== undefined) {
      const dose = store.doses.find((entry) => entry.id === id)
      if (!dose) return send(res, 404, { message: "Dose não encontrada." })
      if (rest.length === 3 && action === "schedule" && method === "PUT") return scheduleDose(req, res, dose, user)
      if (rest.length === 3 && action === "cancel-schedule" && method === "POST") return cancelSchedule(res, dose, user)
      if (rest.length === 3 && action === "apply" && method === "POST") return applyDose(req, res, dose, user)
      if (rest.length === 3 && action === "application" && method === "PATCH") return correctApplication(req, res, dose, user)
      if (rest.length === 3 && action === "history" && method === "GET") return doseHistory(res, dose)
    }

    if (area === "professionals") {
      if (rest.length === 1 && method === "GET") return listProfessionals(res, params)
      if (rest.length === 1 && method === "POST") return createProfessional(req, res)
      const professional = store.professionals.find((entry) => entry.id === id)
      if (rest.length === 2 && method === "PATCH") {
        return professional ? updateProfessional(req, res, professional) : send(res, 404, { message: "Profissional não encontrado." })
      }
    }

    if (area === "agenda" && rest.length === 1 && method === "GET") return agenda(res, params)

    return send(res, 404, { message: "Rota não encontrada." })
  }

  return { handle, seed }
}
