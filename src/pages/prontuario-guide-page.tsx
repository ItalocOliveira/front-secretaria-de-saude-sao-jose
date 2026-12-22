/**
 * Guia TEMPORÁRIO, só do `TESTER`: explica a comunicação entre APACs, laboratório e prontuário durante os testes.
 * Página estática (nenhuma chamada à API). Para remover: este arquivo, a rota `/guia`, o item do menu e
 * `PRONTUARIO_GUIDE_ROLES`.
 */
import { InfoIcon } from "lucide-react"
import { Link } from "react-router"

import { REVIEW_STATE_BADGE, REVIEW_STATE_LABEL } from "@/lib/prontuario"
import { AppHeader } from "@/components/layout/app-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

type Module = "Laboratório" | "Prontuário" | "APACs"

const MODULE_BADGE = { Laboratório: "info", Prontuário: "success", APACs: "warning" } as const

type Step = { module: Module; who: string; action: string; effect: string }

const MODULES: { module: Module; who: string; sends: string; receives: string }[] = [
  {
    module: "Laboratório",
    who: "Equipe do laboratório",
    sends: "O laudo liberado, para o médico que pediu o exame, e as respostas às perguntas dele.",
    receives: "Se esse médico já visualizou e analisou o laudo, e as perguntas sobre ele.",
  },
  {
    module: "Prontuário",
    who: "Médico",
    sends: "Leitura e análise do laudo, perguntas ao laboratório; resposta e anexos da pendência de APAC.",
    receives: "Laudos dos exames que pediu e APACs que a Regulação devolveu.",
  },
  {
    module: "APACs",
    who: "Regulação",
    sends: "A pendência: médico, motivo, o que falta e anexos.",
    receives: "Aviso de leitura e a resposta do médico.",
  },
]

const REPORT_STEPS: Step[] = [
  {
    module: "Laboratório",
    who: "Recepção ou equipe",
    action: "Abre a ficha e escolhe o médico solicitante.",
    effect: "É essa escolha que decide quem vai receber o laudo.",
  },
  {
    module: "Laboratório",
    who: "Equipe",
    action: "Envia o PDF do laudo e confirma.",
    effect: "Fica “Aguardando revisão”. O médico ainda não vê nada.",
  },
  {
    module: "Laboratório",
    who: "Bioquímico, biomédico ou coordenador",
    action: "Abre o PDF, confere e libera.",
    effect: "O laudo entra em Prontuário → Exames como “Não visualizado”.",
  },
  {
    module: "Prontuário",
    who: "Médico",
    action: "Clica em “Abrir laudo” e o PDF aparece.",
    effect: "No laboratório, o avatar do médico fica azul (visualizado).",
  },
  {
    module: "Prontuário",
    who: "Médico",
    action: "Escreve a avaliação e marca como analisado.",
    effect: "O avatar fica verde. A análise não muda mais e o texto é só do médico.",
  },
  {
    module: "Prontuário",
    who: "Médico",
    action: "Registra a evolução clínica do paciente.",
    effect: "Rascunho → Concluída. Erro se corrige retificando; nada é apagado.",
  },
]

const QUESTION_STEPS: Step[] = [
  {
    module: "Prontuário",
    who: "Médico",
    action: "Abre o laudo e pergunta em “Esclarecimento com o laboratório”.",
    effect: "A pergunta entra em “Perguntas de médicos”, em Resultados de exames, como “1 nova”.",
  },
  {
    module: "Laboratório",
    who: "Equipe do laboratório",
    action: "Clica em “Responder” e lê a pergunta.",
    effect: "Se sair sem responder, ela continua na lista como “Sem resposta”.",
  },
  {
    module: "Laboratório",
    who: "Equipe do laboratório",
    action: "Envia a resposta.",
    effect: "A pergunta sai da lista e a fila do médico mostra “Resposta nova”.",
  },
  {
    module: "Prontuário",
    who: "Médico",
    action: "Abre o laudo e lê a resposta.",
    effect: "A conversa continua enquanto essa for a versão atual do laudo. Nada é editado nem apagado.",
  },
]

const REVIEW_STEPS: Step[] = [
  {
    module: "APACs",
    who: "Regulação",
    action: "Abre a APAC e clica em “Encaminhar ao médico”.",
    effect: "Fica “Aguardando leitura” (avatar cinza). Só existe uma pendência aberta por APAC.",
  },
  {
    module: "APACs",
    who: "Regulação",
    action: "Se precisar, abre “Histórico” e anexa arquivos ao pedido.",
    effect: "Dá para remover um anexo enviado por engano, até o médico reenviar a resposta.",
  },
  {
    module: "Prontuário",
    who: "Médico",
    action: "Clica em “Exibir” em Pendências de APACs.",
    effect: "A Regulação passa a ver “Lida” (avatar azul).",
  },
  {
    module: "Prontuário",
    who: "Médico",
    action: "Escreve a resposta e anexa o que for preciso.",
    effect: "O rascunho se salva sozinho e a Regulação não o vê. Anexo errado sai pelo botão “Remover”.",
  },
  {
    module: "Prontuário",
    who: "Médico",
    action: "Clica em “Reenviar para a regulação”.",
    effect: "Fica “Revisada” (avatar verde). Verde quer dizer respondida, não aprovada.",
  },
  {
    module: "APACs",
    who: "Regulação",
    action: "Em APACs → Pendências, clica em “Visualizar resposta”.",
    effect: "Abre o pedido e a resposta, com a foto de quem escreveu e os anexos, uma devolução por vez.",
  },
  {
    module: "APACs",
    who: "Regulação",
    action: "Conclui a pendência ou pede novo complemento.",
    effect: "“Concluída” encerra e vai para as arquivadas. “Retornada” abre a devolução seguinte e o ciclo recomeça.",
  },
]

const USE_CASES: { title: string; scenario: string; steps: string[]; to: string; linkLabel: string }[] = [
  {
    title: "Exame alterado",
    scenario: "A glicemia de Maria veio alta e o médico precisa saber sem depender de ela levar o papel.",
    steps: [
      "O laboratório libera o laudo.",
      "O médico abre o laudo, registra a análise e a conduta na evolução.",
      "O laboratório vê que o laudo foi visto e analisado.",
    ],
    to: "/prontuario/exames",
    linkLabel: "Ir para Exames",
  },
  {
    title: "Justificativa incompleta",
    scenario: "A APAC de João foi devolvida porque a justificativa clínica não explica a urgência.",
    steps: [
      "A Regulação encaminha com o motivo “Complemento de justificativa”.",
      "O médico lê, completa a justificativa e reenvia.",
      "A Regulação conclui a pendência e a APAC segue o fluxo normal.",
    ],
    to: "/apacs",
    linkLabel: "Ir para APACs",
  },
  {
    title: "Falta um documento",
    scenario: "O pedido de Ana precisa do resultado de um exame anexado.",
    steps: [
      "A Regulação encaminha com o motivo “Documento faltante”.",
      "O médico acha o exame em Prontuário → Exames e anexa o PDF na resposta (o anexo é manual).",
      "Se ainda faltar algo, a Regulação pede novo complemento: abre a 2ª devolução.",
    ],
    to: "/prontuario/pendencias",
    linkLabel: "Ir para Pendências de APACs",
  },
  {
    title: "Dúvida sobre o laudo",
    scenario: "O médico não tem certeza de um valor e quer confirmar com o laboratório antes da conduta.",
    steps: [
      "O médico pergunta pelo próprio laudo.",
      "O laboratório responde em “Perguntas de médicos” ou em “Conversa com o médico”, na ficha.",
      "Se o laudo for retificado, a conversa antiga fica só para leitura.",
    ],
    to: "/laboratorio/resultados",
    linkLabel: "Ir para Perguntas de médicos",
  },
  {
    title: "Laudo corrigido",
    scenario: "O laboratório percebe um erro em um laudo que o médico já tinha analisado.",
    steps: [
      "O laboratório usa “Retificar” e libera a nova versão.",
      "Ela volta à fila do médico como não visualizada.",
      "A leitura e a análise da versão antiga continuam guardadas.",
    ],
    to: "/laboratorio/resultados",
    linkLabel: "Ir para Resultados de exames",
  },
  {
    title: "Arquivo anexado por engano",
    scenario: "O médico anexou o exame de outro dia na resposta e percebeu antes de reenviar.",
    steps: [
      "Ele clica em “Remover” ao lado do arquivo.",
      "Anexa o arquivo certo.",
      "Só então reenvia: depois disso os anexos não mudam mais.",
    ],
    to: "/prontuario/pendencias",
    linkLabel: "Ir para Pendências de APACs",
  },
]

const REVIEW_STATES = ["AGUARDANDO_LEITURA", "LIDA", "REVISADA", "CONFERIDA", "RETORNADA"] as const

const NOT_INCLUDED = [
  "Não há ligação direta entre APACs e laboratório: quem liga os dois é o médico, pelo prontuário.",
  "Não há notificação no sino: cada um precisa abrir a sua fila.",
  "O laboratório não inicia conversa: só responde onde o médico perguntou.",
  "A conversa sobre o laudo é só texto, sem anexos, e não é em tempo real: aparece ao abrir ou em “Atualizar”.",
  "O médico não edita os dados da APAC.",
  "Reenviar a pendência não aprova a APAC, não muda o status dela e não envia nada a sistema externo.",
]

function Lifecycle({ steps }: { steps: Step[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((step, index) => (
        <li key={step.action} className="flex gap-4">
          <div className="flex flex-col items-center">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-medium tabular-nums">
              {index + 1}
            </span>
            {index < steps.length - 1 ? <span className="w-px flex-1 bg-border" aria-hidden /> : null}
          </div>
          <div className="flex min-w-0 flex-col gap-1 pb-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={MODULE_BADGE[step.module]}>{step.module}</Badge>
              <span className="text-sm text-muted-foreground">{step.who}</span>
            </div>
            <p className="font-medium">{step.action}</p>
            <p className="text-sm text-muted-foreground">{step.effect}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function ProntuarioGuidePage() {
  return (
    <>
      <AppHeader section="Guia do fluxo" />

      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">Guia do fluxo</h1>
          <p className="text-muted-foreground">
            Como APACs, laboratório e prontuário conversam. Página temporária, só para quem está testando.
          </p>
        </div>

        <div className="grid gap-4 *:min-w-0 lg:grid-cols-3">
          {MODULES.map((item) => (
            <Card key={item.module}>
              <CardHeader>
                <CardTitle>
                  <Badge variant={MODULE_BADGE[item.module]}>{item.module}</Badge>
                </CardTitle>
                <CardDescription>{item.who}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                <p>
                  <span className="font-medium">Envia: </span>
                  {item.sends}
                </p>
                <p>
                  <span className="font-medium">Recebe: </span>
                  {item.receives}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Ciclo de vida da comunicação</CardTitle>
            <CardDescription>Quem faz o quê, na ordem, e o que o outro lado passa a ver.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="laudo" className="gap-5">
              <TabsList>
                <TabsTrigger value="laudo">Laudo</TabsTrigger>
                <TabsTrigger value="duvida">Dúvida</TabsTrigger>
                <TabsTrigger value="pendencia">Pendência de APAC</TabsTrigger>
              </TabsList>
              <TabsContent value="laudo">
                <Lifecycle steps={REPORT_STEPS} />
              </TabsContent>
              <TabsContent value="duvida">
                <Lifecycle steps={QUESTION_STEPS} />
              </TabsContent>
              <TabsContent value="pendencia" className="flex flex-col gap-5">
                <Lifecycle steps={REVIEW_STEPS} />
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Situações da pendência:</span>
                  {REVIEW_STATES.map((state) => (
                    <Badge key={state} variant={REVIEW_STATE_BADGE[state]}>
                      {REVIEW_STATE_LABEL[state]}
                    </Badge>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3">
          <h2 className="font-heading text-lg font-bold">Casos de uso</h2>
          <div className="grid gap-4 *:min-w-0 md:grid-cols-2">
            {USE_CASES.map((useCase) => (
              <Card key={useCase.title}>
                <CardHeader>
                  <CardTitle>{useCase.title}</CardTitle>
                  <CardDescription>{useCase.scenario}</CardDescription>
                </CardHeader>
                <CardContent className="flex-1">
                  <ol className="flex list-decimal flex-col gap-1 pl-4 text-sm">
                    {useCase.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </CardContent>
                <CardFooter>
                  <Button variant="outline" size="sm" nativeButton={false} render={<Link to={useCase.to} />}>
                    {useCase.linkLabel}
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>

        <Alert>
          <InfoIcon />
          <AlertTitle>O que este fluxo ainda não faz</AlertTitle>
          <AlertDescription>
            <ul className="flex list-disc flex-col gap-1 pl-4">
              {NOT_INCLUDED.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>

        <p className="text-sm text-muted-foreground">
          No modo de teste, o tester faz todos os papéis, inclusive liberar o laudo. Os exemplos acima usam pacientes
          fictícios.
        </p>
      </div>
    </>
  )
}
