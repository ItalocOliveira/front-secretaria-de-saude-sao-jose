import { useState, type ComponentType } from "react"
import { Link, useLocation, useNavigate } from "react-router"
import { WorkflowIcon, ChevronDownIcon } from "lucide-react"

import {
  AlmoxarifadoIcon,
  AgendamentosIcon,
  ApacsIcon,
  DashboardIcon,
  DocumentosIcon,
  EmailIcon,
  FichasIcon,
  LaboratorioIcon,
  PendenciasIcon,
  RelatoriosIcon,
  VacinacaoIcon,
  WhatsappIcon,
  type IcosIconProps,
} from "@/components/icons/icos-icons"
import type { UserRole } from "@/lib/apac"
import {
  APAC_ROLES,
  DASHBOARD_ROLES,
  DOCUMENT_ROLES,
  homeRouteFor,
  ITEM_ROLES,
  LABORATORY_ROLES,
  PRONTUARIO_GUIDE_ROLES,
  APAC_REVIEW_ROLES,
  LABORATORY_ORDER_ONLY_ROLES,
  PATIENT_RECORD_ROLES,
  PRONTUARIO_ROLES,
  REPORT_ROLES,
  RETURN_RECEPTION_ROLES,
  VACCINATION_ROLES,
} from "@/lib/permissions"
import { LABORATORY_SECTIONS } from "@/lib/laboratory-sections"
import { PRONTUARIO_SECTIONS } from "@/lib/prontuario-sections"
import { VACCINATION_SECTIONS } from "@/lib/vaccination-sections"
import { useSession } from "@/hooks/use-session"
import { useTenantName } from "@/hooks/use-tenant"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

type NavSubItem = {
  title: string
  icon: ComponentType
  url: string
  /** Ausente = qualquer cargo que veja o módulo. */
  roles?: readonly UserRole[]
  /** Outra rota que também deixa este item marcado (página aberta por um botão, fora do menu). */
  activeAlias?: string
}

type NavItem = {
  title: string
  icon: ComponentType<IcosIconProps>
  /** Ausente enquanto a tela não existe — o item vira um botão desabilitado. */
  url?: string
  /**
   * Páginas do módulo. Com elas, o botão abre uma cascata no menu em vez de ser um link simples
   * (o módulo é o prefixo `url`; ao sair dele a cascata fecha sozinha).
   */
  children?: readonly NavSubItem[]
  badge?: number
  /** Ausente = visível para qualquer perfil autenticado. */
  roles?: readonly UserRole[]
}

const NAV_ITEMS: NavItem[] = [
  { title: "Gerenciamento", icon: DashboardIcon, url: "/dashboard", roles: DASHBOARD_ROLES },
  {
    title: "APACs",
    icon: ApacsIcon,
    url: "/apacs",
    roles: APAC_ROLES,
    // Sem a segunda página (cargo fora do prontuário), o item continua um link simples.
    children: [
      { title: "APACs", icon: ApacsIcon, url: "/apacs" },
      { title: "Pendências", icon: PendenciasIcon, url: "/apacs/pendencias", roles: APAC_REVIEW_ROLES },
    ],
  },
  {
    title: "Vacinação infantil",
    icon: VacinacaoIcon,
    url: "/vacinacao",
    roles: VACCINATION_ROLES,
    children: VACCINATION_SECTIONS.map((section) => ({
      title: section.title,
      icon: section.icon,
      url: `/vacinacao/${section.slug}`,
    })),
  },
  {
    title: "Laboratório",
    icon: LaboratorioIcon,
    url: "/laboratorio",
    roles: LABORATORY_ROLES,
    children: LABORATORY_SECTIONS.filter((section) => section.hidden !== true).map((section) => ({
      title: section.title,
      icon: section.icon,
      url: `/laboratorio/${section.slug}`,
      roles: section.roles,
      activeAlias: LABORATORY_SECTIONS.find((other) => other.parent === section.slug)
        ? `/laboratorio/${LABORATORY_SECTIONS.find((other) => other.parent === section.slug)?.slug}`
        : undefined,
    })),
  },
  // Quem só pede exames (sem lista de fichas).
  { title: "Pedir exames", icon: LaboratorioIcon, url: "/pedido-de-exames", roles: LABORATORY_ORDER_ONLY_ROLES },
  // Para quem cadastra paciente e não tem o Gerenciamento (recepção e laboratório); os demais usam o atalho de lá.
  {
    title: "Novo paciente",
    icon: FichasIcon,
    url: "/pacientes/novo",
    roles: PATIENT_RECORD_ROLES.filter((role) => !DASHBOARD_ROLES.includes(role)),
  },
  {
    title: "Prontuário",
    icon: FichasIcon,
    url: "/prontuario",
    // Médico (`PRONTUARIO_ROLES`) e recepção (`RETURN_RECEPTION_ROLES`): cada página diz quem a vê.
    roles: [...new Set([...PRONTUARIO_ROLES, ...RETURN_RECEPTION_ROLES])],
    children: [
      ...PRONTUARIO_SECTIONS.map((section) => ({
        title: section.title,
        icon: section.icon,
        url: `/prontuario/${section.slug}`,
        roles: section.slug === "retornos" ? [...PRONTUARIO_ROLES, ...RETURN_RECEPTION_ROLES] : PRONTUARIO_ROLES,
      })),
      { title: "Agendamentos", icon: AgendamentosIcon, url: "/prontuario/agendamentos", roles: RETURN_RECEPTION_ROLES },
    ],
  },
  // Temporário, durante os testes do prontuário.
  { title: "Guia do fluxo", icon: WorkflowIcon, url: "/guia", roles: PRONTUARIO_GUIDE_ROLES },
  { title: "Almoxarifado", icon: AlmoxarifadoIcon, url: "/almoxarifado", roles: ITEM_ROLES },
  { title: "Documentos", icon: DocumentosIcon, url: "/documents", roles: DOCUMENT_ROLES },
  { title: "Relatórios", icon: RelatoriosIcon, url: "/relatorios", roles: REPORT_ROLES },
]

const SUPPORT_EMAIL = "italo.oliveira@wirgo.com.br"
// Abre o Gmail já com o destinatário preenchido (mailto depende de um cliente de e-mail configurado).
const SUPPORT_EMAIL_URL = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}`

const SUPPORT_WHATSAPP_LABEL = "+55 (83) 9379-4071"
const SUPPORT_WHATSAPP_MESSAGE = "Olá, gostaria de iniciar um atendimento de suporte."
const SUPPORT_WHATSAPP_URL = `https://wa.me/558393794071?text=${encodeURIComponent(SUPPORT_WHATSAPP_MESSAGE)}`

const APP_VERSION = "2.1.0"

/**
 * Botões de módulo em "cartão": grandes, com ícone em destaque. Recolhida, a sidebar volta ao
 * tamanho de ícone (os `group-data-[collapsible=icon]` desfazem o tamanho do cartão). Animação leve
 * (sobe 1px e o ícone cresce no hover; encolhe no clique), só sem `prefers-reduced-motion`.
 */
const MODULE_BUTTON_CLASS =
  "h-16 gap-4 rounded-xl motion-safe:transition-[width,height,padding,transform,box-shadow,background-color] motion-safe:duration-100 motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 motion-safe:active:scale-[0.98] motion-safe:[&_svg]:transition-transform motion-safe:[&_svg]:duration-100 motion-safe:hover:[&_svg]:scale-110 motion-safe:active:[&_svg]:scale-95 px-4 text-base font-medium data-active:shadow-[0_0_0_1.5px_var(--info)] [&_svg]:size-8 group-data-[collapsible=icon]:h-9 group-data-[collapsible=icon]:gap-2 group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:[&_svg]:size-5"

/** Módulo com várias páginas: o botão abre/fecha a cascata; fora do módulo ela fica fechada. */
function NavGroup({ item, url, pages }: { item: NavItem; url: string; pages: readonly NavSubItem[] }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const active = pathname === url || pathname.startsWith(`${url}/`)
  const [open, setOpen] = useState(active)
  const [wasActive, setWasActive] = useState(active)

  // Mudou de módulo: a cascata acompanha (abre ao entrar, fecha ao sair), sem efeito.
  if (wasActive !== active) {
    setWasActive(active)
    setOpen(active)
  }

  const toggle = () => {
    // Fora do módulo, o clique entra na primeira página; dentro dele, só abre/fecha a cascata.
    if (!active) {
      void navigate(pages[0].url)
      return
    }
    setOpen((current) => !current)
  }

  return (
    <SidebarMenuItem>
      <Collapsible open={open && active} onOpenChange={setOpen}>
        <SidebarMenuButton
          variant="outline"
          className={MODULE_BUTTON_CLASS}
          isActive={active}
          tooltip={item.title}
          aria-expanded={open && active}
          onClick={toggle}
        >
          <item.icon />
          <span>{item.title}</span>
          <ChevronDownIcon
            className="ml-auto size-4! transition-transform group-data-[collapsible=icon]:hidden in-aria-expanded:rotate-180"
            aria-hidden
          />
        </SidebarMenuButton>
        <CollapsibleContent>
          <SidebarMenuSub className="mt-1">
            {pages.map((child) => (
              <SidebarMenuSubItem key={child.url}>
                <SidebarMenuSubButton
                  isActive={pathname === child.url || pathname === child.activeAlias}
                  render={<Link to={child.url} />}
                >
                  <child.icon />
                  <span>{child.title}</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  )
}

function NavMenu({ items }: { items: NavItem[] }) {
  const { pathname } = useLocation()
  const { claims } = useSession()

  // Esconde o que o perfil não alcança. A API continua barrando com 403; isto só
  // evita oferecer um caminho que termina em "acesso negado".
  const allowed = (roles: readonly UserRole[] | undefined) =>
    roles === undefined || (claims !== null && roles.includes(claims.role))
  const visibleItems = items
    .filter((item) => allowed(item.roles))
    .map((item) =>
      item.children === undefined ? item : { ...item, children: item.children.filter((page) => allowed(page.roles)) }
    )

  return (
    <SidebarMenu className="gap-2 group-data-[collapsible=icon]:gap-1">
      {visibleItems.map((item) =>
        item.url && item.children && item.children.length > 1 ? (
          <NavGroup key={item.title} item={item} url={item.url} pages={item.children} />
        ) : item.url ? (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton
              variant="outline"
              className={MODULE_BUTTON_CLASS}
              isActive={pathname.startsWith(item.url)}
              tooltip={item.title}
              render={<Link to={item.url} />}
            >
              <item.icon />
              <span>{item.title}</span>
            </SidebarMenuButton>
            {item.badge ? <SidebarMenuBadge>{item.badge}</SidebarMenuBadge> : null}
          </SidebarMenuItem>
        ) : (
          <SidebarMenuItem key={item.title}>
            <Tooltip>
              <TooltipTrigger
                render={<SidebarMenuButton aria-disabled variant="outline" className={MODULE_BUTTON_CLASS} />}
              >
                <item.icon />
                <span>{item.title}</span>
              </TooltipTrigger>
              <TooltipContent side="right">Em breve</TooltipContent>
            </Tooltip>
            {item.badge ? <SidebarMenuBadge>{item.badge}</SidebarMenuBadge> : null}
          </SidebarMenuItem>
        )
      )}
    </SidebarMenu>
  )
}

export function AppSidebar() {
  const { claims } = useSession()
  // Município do endereço: deixa claro em qual prefeitura a pessoa está logada.
  const tenantName = useTenantName()

  // Nem todo perfil enxerga APACs, então o logo leva para a home de cada um.
  const homeRoute = claims === null ? "/" : homeRouteFor(claims.role)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" tooltip="ICOS" render={<Link to={homeRoute} />}>
              <img src="/logo_icos.png" alt="" className="size-8 shrink-0 object-contain" />
              <div className="flex min-w-0 flex-col gap-0.5 leading-none">
                {/* `data-icos-brand`: destino do deslizamento da `WelcomeSplash`. */}
                <span data-icos-brand className="truncate text-xl font-bold tracking-wide">
                  ICOS
                </span>
                {tenantName === undefined ? null : (
                  <span className="truncate text-xs text-muted-foreground">{tenantName}</span>
                )}
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navegação</SidebarGroupLabel>
          <SidebarGroupContent>
            <NavMenu items={NAV_ITEMS} />
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-auto">
          <SidebarGroupLabel>Suporte</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={SUPPORT_EMAIL}
                  render={<a href={SUPPORT_EMAIL_URL} target="_blank" rel="noopener noreferrer" />}
                >
                  <EmailIcon />
                  <span className="truncate">{SUPPORT_EMAIL}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={`WhatsApp ${SUPPORT_WHATSAPP_LABEL}`}
                  render={<a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" />}
                >
                  <WhatsappIcon />
                  <span className="truncate">{SUPPORT_WHATSAPP_LABEL}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
        <span className="text-xs text-muted-foreground">Versão {APP_VERSION}</span>
      </SidebarFooter>
    </Sidebar>
  )
}
