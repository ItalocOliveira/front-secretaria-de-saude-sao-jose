import { CopyValue } from "@/components/copy-value"

/** Documento da criança (CPF ou CNS), copiável — nunca vai para URL ou log. */
export function ChildDocument({ cpf, cns }: { cpf: string | undefined; cns: string | undefined }) {
  if (cpf) return <CopyValue kind="CPF" prefix="CPF" value={cpf} />
  if (cns) return <CopyValue kind="CNS" prefix="CNS" value={cns} />
  return "—"
}
