import type { ComponentProps } from "react"
import {
  BrushCleaningIcon,
  FlaskConicalIcon,
  PaperclipIcon,
  PillIcon,
  ShoppingBasketIcon,
  StethoscopeIcon,
  SyringeIcon,
  type LucideIcon,
} from "lucide-react"

import type { ItemType } from "@/lib/itens"

type IconProps = ComponentProps<"svg">

/**
 * O `lucide-react` não tem dente: desenhado no mesmo grid e traço dos ícones dele
 * (24×24, `stroke-width` 2, pontas redondas, `currentColor`).
 */
function ToothIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M7.5 3C5 3 3 5 3 7.5c0 2.2.9 3.6 1.6 5.1.6 1.4.9 3 1.2 4.8.3 2 .9 3.6 2 3.6 1.3 0 1.6-2 2-3.8.3-1.4.9-2.7 2.2-2.7s1.9 1.3 2.2 2.7c.4 1.8.7 3.8 2 3.8 1.1 0 1.7-1.6 2-3.6.3-1.8.6-3.4 1.2-4.8.7-1.5 1.6-2.9 1.6-5.1C21 5 19 3 16.5 3c-1.8 0-2.8.9-4.5.9S9.3 3 7.5 3Z" />
    </svg>
  )
}

/** Escolha aprovada em `mockups/icones-almoxarifado.html`. */
const ITEM_TYPE_ICON: Record<ItemType, LucideIcon | typeof ToothIcon> = {
  MEDICAMENTO: PillIcon,
  ODONTOLOGICO: ToothIcon,
  LABORATORIAL: FlaskConicalIcon,
  EXPEDIENTE: PaperclipIcon,
  INSUMO: SyringeIcon,
  CONSUMO_GERAL: ShoppingBasketIcon,
  MATERIAL_DE_LIMPEZA: BrushCleaningIcon,
  EQUIPAMENTO: StethoscopeIcon,
}

/** Ícone do tipo de item do almoxarifado. Decorativo: o rótulo do tipo sempre vai ao lado. */
export function ItemTypeIcon({ type, ...props }: { type: ItemType } & IconProps) {
  const Icon = ITEM_TYPE_ICON[type] ?? PaperclipIcon
  return <Icon aria-hidden="true" {...props} />
}
