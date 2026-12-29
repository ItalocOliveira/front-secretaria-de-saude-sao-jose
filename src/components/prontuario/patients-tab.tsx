import { useMemo, useState } from "react"
import { SearchIcon, XIcon } from "lucide-react"

import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import type { PatientSummary } from "@/api/prontuario"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { usePatientSearch } from "@/hooks/use-prontuario"
import { formatPatientBirth } from "@/lib/prontuario"
import { PatientRecordView } from "@/components/prontuario/patient-record-view"
import { ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { ListPagination } from "@/components/list-pagination"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

/**
 * Prontuário global (comunicado 2026-12-29): busca de qualquer paciente do município. O texto pesquisado e o paciente
 * aberto ficam só no estado da tela, nunca na URL.
 */
export function PatientsTab() {
  const [text, setText] = useState("")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<PatientSummary | null>(null)
  const search = useDebouncedValue(text.trim())
  // Um id por texto pesquisado: é ele, e não o texto, que vai na chave do cache.
  const searchId = useMemo(() => ({ search, id: crypto.randomUUID() }), [search]).id
  const patients = usePatientSearch(searchId, search, page)

  const type = (value: string) => {
    setText(value)
    setPage(1)
  }

  if (selected !== null) {
    return <PatientRecordView key={selected.id} patient={selected} onBack={() => setSelected(null)} />
  }

  return (
    <div className="flex flex-col gap-4">
      <ErrorAlert error={patients.error} title="Não foi possível buscar os pacientes" />

      <Card className="gap-0">
        <div className="border-b px-4 pb-4">
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Buscar por nome, CPF ou CNS"
              placeholder="Buscar por nome, CPF ou CNS"
              autoComplete="off"
              maxLength={MAX_SEARCH_LENGTH}
              value={text}
              onChange={(event) => type(event.target.value)}
            />
            {text === "" ? null : (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label="Limpar busca" onClick={() => type("")}>
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
        </div>

        <CardContent>
          {patients.data === undefined ? (
            patients.error === null ? (
              <ListSkeleton />
            ) : null
          ) : patients.data.data.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Nenhum paciente</EmptyTitle>
                <EmptyDescription>Confira o nome ou digite o CPF ou CNS completo.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Paciente</TableHead>
                  <TableHead>Nascimento</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patients.data.data.map((patient) => (
                  <TableRow key={patient.id}>
                    <TableCell className="font-medium">{patient.name}</TableCell>
                    <TableCell className="tabular-nums">{formatPatientBirth(patient)}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => setSelected(patient)}>
                        Abrir prontuário
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {patients.data === undefined ? null : (
          <ListPagination pagination={patients.data.pagination} label="pacientes" onPageChange={setPage} />
        )}
      </Card>
    </div>
  )
}
