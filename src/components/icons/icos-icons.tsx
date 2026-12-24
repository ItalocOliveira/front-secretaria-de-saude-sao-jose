import type { SVGProps } from "react"

import { cn } from "@/lib/utils"

/**
 * Ícones próprios do ICOS (menu). Grade 24×24, traço de 1,75 e um acento por ícone no token
 * `--info` (legível nos dois temas): `ACCENT` traça e `ACCENT_FILL` preenche de leve.
 * O desenho aprovado vive em `mockups/icones-icos-temp.html`.
 */
const ACCENT = "stroke-info"
const ACCENT_FILL = "fill-info/20 stroke-info"

function IcosIcon({ className, children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      {children}
    </svg>
  )
}

export type IcosIconProps = SVGProps<SVGSVGElement>

/** Grade de quatro módulos; um em destaque. */
export function DashboardIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <rect x="3" y="3" width="8" height="8" rx="2.5" />
      <rect className={ACCENT_FILL} x="13" y="3" width="8" height="8" rx="2.5" />
      <rect x="3" y="13" width="8" height="8" rx="2.5" />
      <rect x="13" y="13" width="8" height="8" rx="2.5" />
    </IcosIcon>
  )
}

/** Documento dobrado com a cruz de autorização. */
export function ApacsIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path d="M14 3v4a1 1 0 0 0 1 1h4" />
      <path className={ACCENT} d="M12 11.5v5M9.5 14h5" />
    </IcosIcon>
  )
}

/** Seringa com líquido e brilho. */
export function VacinacaoIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <g transform="translate(1.5 1.5) rotate(45 12 12) scale(.88) translate(1.6 1.6)">
        <path d="M9 2h6M12 2v4M7 6h10" />
        <rect x="9" y="6" width="6" height="10" rx="1.2" />
        <rect className={ACCENT_FILL} x="9" y="11" width="6" height="5" rx="1.2" />
        <path d="M12 16v5.5" />
      </g>
      <path className={ACCENT} d="M5.5 3v4M3.5 5h4" />
    </IcosIcon>
  )
}

/** Duas pessoas; a da frente em destaque. */
export function UsuariosIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <circle className={ACCENT_FILL} cx="9.5" cy="8" r="3.3" />
      <path d="M3.5 20c0-3.6 2.6-6 6-6s6 2.4 6 6" />
      <path d="M16 4.9a3.2 3.2 0 0 1 0 6.2" />
      <path d="M18.2 14.4c1.9.8 3.3 2.6 3.3 5.6" />
    </IcosIcon>
  )
}

/** Caixa isométrica com a tampa destacada. */
export function AlmoxarifadoIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <path d="M3 7.8 12 3l9 4.8v8.4L12 21l-9-4.8z" />
      <path className={ACCENT_FILL} d="M3 7.8 12 12.6l9-4.8L12 3z" />
      <path d="M12 12.6V21" />
      <path className={ACCENT} d="M7.5 5.4 16.5 10.2" />
    </IcosIcon>
  )
}

/** Ofício com selo de aprovação. */
export function DocumentosIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <path d="M17.5 12.5V5a2 2 0 0 0-2-2h-9a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h6" />
      <path d="M8 8h5M8 12h3" />
      <circle className={ACCENT_FILL} cx="17" cy="17" r="3.6" />
      <path className={ACCENT} d="M15.5 17.1l1.1 1.1 2-2.3" />
      <path d="M15.2 20.4 14.6 23l2.4-1.2 2.4 1.2-.6-2.6" strokeWidth={1.4} />
    </IcosIcon>
  )
}

/** Prancheta com colunas; a maior em destaque. */
export function RelatoriosIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <rect x="5" y="4" width="14" height="17" rx="2.5" />
      <rect className={ACCENT_FILL} x="9" y="2" width="6" height="4" rx="1.2" />
      <path d="M9 17v-2.5M12 17v-5" />
      <path className={ACCENT} d="M15 17v-7.5" />
    </IcosIcon>
  )
}

/** Lupa conferindo o registro. */
export function AuditoriaIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <circle cx="10.5" cy="10.5" r="7" />
      <path d="M15.6 15.6 21 21" />
      <path className={ACCENT} d="M7.6 10.6l2.1 2.1 3.8-4.2" />
    </IcosIcon>
  )
}

/** Envelope com a aba destacada. */
export function EmailIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <rect x="3" y="5" width="18" height="14" rx="3.5" />
      <path className={ACCENT_FILL} d="M3.4 7.6 12 13.4l8.6-5.8" />
    </IcosIcon>
  )
}

/** Balão de conversa com a cruz de saúde. */
export function WhatsappIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <path d="M4 20.2l1.3-4.1A8.5 8.5 0 1 1 8 18.8z" />
      <path className={ACCENT} d="M12 8.6v5.2M9.4 11.2h5.2" />
    </IcosIcon>
  )
}

/** Bebê: cabeça grande com topete, carinha e um corpo pequeno (proporção de criança, não de adulto). */
export function CriancasIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <circle className={ACCENT_FILL} cx="12" cy="10" r="6.5" />
      <path d="M10.6 3.8c.1-1 1.1-1.6 2.1-1.3" />
      <path d="M9.4 9.6h.01M14.6 9.6h.01" />
      <path d="M10.6 12.3c.8.8 2 .8 2.8 0" />
      <path d="M8.2 20.8c0-2 1.6-3.2 3.8-3.2s3.8 1.2 3.8 3.2" />
    </IcosIcon>
  )
}

/** Pauta do dia: três horários, o próximo em destaque. */
export function AgendaIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path className={ACCENT} d="M7.8 8.6h.01M11.5 8.6h5" />
      <path d="M7.8 12.4h.01M11.5 12.4h3.5" />
      <path d="M7.8 16.2h.01M11.5 16.2h5" />
    </IcosIcon>
  )
}

/** Profissional de saúde: cabeça, ombros e a cruz no jaleco. */
export function ProfissionaisIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <circle className={ACCENT_FILL} cx="12" cy="7.6" r="3.4" />
      <path d="M4.5 20.5c0-3.7 3.1-6 7.5-6s7.5 2.3 7.5 6" />
      <path className={ACCENT} d="M15.4 17.6h3M16.9 16.1v3" />
    </IcosIcon>
  )
}

/** Calendário mensal com argolas; um dia marcado. */
export function CalendarioIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
      <path d="M7.6 13.8h.01M11.4 13.8h.01M7.6 17.2h.01M11.4 17.2h.01" />
      <rect className={ACCENT_FILL} x="14.2" y="12.6" width="3.6" height="3.6" rx="1.1" />
    </IcosIcon>
  )
}

/** Frasco de laboratório com o líquido em destaque. */
export function LaboratorioIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <path d="M9.5 3h5M10.5 3v5.6L5 18.2A2.2 2.2 0 0 0 6.9 21.5h10.2A2.2 2.2 0 0 0 19 18.2l-5.5-9.6V3" />
      <path className={ACCENT_FILL} d="M7.6 15.2h8.8l2 3.4a1.2 1.2 0 0 1-1 1.8H6.6a1.2 1.2 0 0 1-1-1.8z" />
      <path className={ACCENT} d="M11 12.2h.01M13.4 13.2h.01" />
    </IcosIcon>
  )
}

/** Ficha de exame: prancheta com linhas e a presilha em destaque. */
export function FichasIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <path d="M9 5H6.5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H15M8 12h8M8 16h5" />
      <rect className={ACCENT_FILL} x="9" y="2.5" width="6" height="4.5" rx="1.4" />
    </IcosIcon>
  )
}

/** Calendário com o horário marcado em destaque. */
export function AgendamentosIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
      <path className={ACCENT} d="m9.3 15 2 2 3.6-3.8" />
    </IcosIcon>
  )
}

/** Documento devolvido: a seta volta para quem precisa completar. */
export function PendenciasIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path d="M14 3v4a1 1 0 0 0 1 1h4" />
      <path className={ACCENT} d="m10.8 10.5-2.3 2.3 2.3 2.3M8.5 12.8h4.3a2.7 2.7 0 0 1 0 5.4h-1.6" />
    </IcosIcon>
  )
}

/** Laudo com a lupa sobre o resultado. */
export function ResultadosIcon(props: IcosIconProps) {
  return (
    <IcosIcon {...props}>
      <path d="M18 10.5V5.5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h5M8.5 8h6M8.5 11.5h3" />
      <circle className={ACCENT_FILL} cx="16.2" cy="15.6" r="3.4" />
      <path className={ACCENT} d="m18.8 18.2 2.4 2.4" />
    </IcosIcon>
  )
}
