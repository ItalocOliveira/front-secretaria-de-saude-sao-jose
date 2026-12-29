import { useHealthAgents, useHealthUnits } from "@/hooks/use-catalog"

/** Unidade que o formulário de APAC assume ao escolher o ACS: a dele, se ainda estiver ativa. */
export function useAgentUnit() {
  const agents = useHealthAgents()
  const units = useHealthUnits()

  return (acs: string) => {
    const code = agents.data?.find((agent) => agent.code === acs)?.unit
    return units.data?.some((unit) => unit.code === code && unit.active) ? (code ?? "") : ""
  }
}
