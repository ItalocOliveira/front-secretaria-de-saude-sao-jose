# Sino: retornos a contatar

Branch da API: `feat/notificacao-retornos`. Mudança **aditiva** em `GET /notifications`, sem migration.

## Retornos a contatar (`returnsToContact`)

Grupo novo (aditivo) para a recepção, por enquanto **só `TESTER`**; para os outros cargos vem `null`. Entra no `total`.

Traz os retornos `AGUARDANDO_CONTATO` e `AUSENTE` (paciente faltou, falta remarcar), o período sugerido mais antigo
primeiro. Some ao agendar ou cancelar. Sem documento, telefone nem motivo clínico: o contato é feito pela tela de
retornos (`GET /returns/:id`).

```ts
returnsToContact: {
  count: number
  items: {
    id: string
    patientName: string
    doctorName: string
    status: "AGUARDANDO_CONTATO" | "AUSENTE"
    suggestedFrom: string // YYYY-MM-DD
    suggestedTo: string | null
  }[] // até 10
} | null
```
