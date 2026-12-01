import { useProcedureOptions, type CatalogOption } from "@/hooks/use-catalog"
import { matchesSearch } from "@/lib/search"
import { Button } from "@/components/ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
} from "@/components/ui/combobox"
import { Spinner } from "@/components/ui/spinner"

const PLACEHOLDER = "Selecione o procedimento"

/**
 * O filtro padrão do Base UI exige o texto contínuo ("oci xyz" não acha
 * "OCI - xyz"). Este ignora acentos/pontuação e aceita as palavras em qualquer ordem.
 */
function filterProcedure(option: CatalogOption, query: string) {
  return matchesSearch(option.search, query)
}

/**
 * Campo de procedimento compartilhado entre criação e edição de APAC. As opções vêm de
 * `GET /procedures` (só ativos); `keep` mantém o procedimento que a APAC já tem, mesmo desativado.
 *
 * A busca fica dentro do popup (e não no próprio campo): com um valor já
 * selecionado — caso da edição — o input exibia o texto do procedimento e não
 * parecia pesquisável. Assim os dois fluxos têm o mesmo campo de busca, vazio a
 * cada abertura.
 */
export function ApacProcedureCombobox({
  id,
  value,
  onValueChange,
  keep,
  invalid = false,
}: {
  id: string
  value: string
  onValueChange: (procedure: string | null) => void
  keep?: string
  invalid?: boolean
}) {
  const { options, isPending, isError } = useProcedureOptions(keep)

  return (
    <Combobox
      items={options}
      filter={filterProcedure}
      value={options.find((option) => option.value === value) ?? null}
      onValueChange={(option) => onValueChange(option?.value ?? null)}
    >
      <ComboboxTrigger
        id={id}
        aria-invalid={invalid}
        disabled={isPending && options.length === 0}
        render={<Button variant="outline" className="w-full justify-between font-normal" />}
      >
        <span className="truncate">
          <ComboboxValue>
            {(option: CatalogOption | null) => option?.label ?? (isPending ? "Carregando procedimentos…" : PLACEHOLDER)}
          </ComboboxValue>
        </span>
        {isPending ? <Spinner /> : null}
      </ComboboxTrigger>
      <ComboboxContent>
        <ComboboxInput showTrigger={false} placeholder="Busque o procedimento" />
        <ComboboxEmpty>
          {isError ? "Não foi possível carregar os procedimentos." : "Nenhum procedimento encontrado."}
        </ComboboxEmpty>
        <ComboboxList>
          {(option: CatalogOption) => (
            <ComboboxItem key={option.value} value={option}>
              {option.active ? option.label : `${option.label} (desativado)`}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
