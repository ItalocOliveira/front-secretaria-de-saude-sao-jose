import { useState } from "react"
import { ChevronDownIcon } from "lucide-react"
import { labSections } from "@/lib/lab-navigation"
import { Link, useLocation } from "react-router"
import { TriangleAlertIcon } from "lucide-react"
import type { ComponentType } from "react"
import {
  type IcosIconProps,
  AlmoxarifadoIcon,
  ApacsIcon,
  DashboardIcon,
  DocumentosIcon,
  EmailIcon,
  RelatoriosIcon,
  WhatsappIcon,
  UsuariosIcon,
  AuditoriaIcon,
  LaboratorioIcon,
} from "@/components/icons/icos-icons"
import type { UserRole } from "@/lib/apac"
import {
  APAC_ROLES,
  AUDIT_ROLES,
  DASHBOARD_ROLES,
  DOCUMENT_ROLES,
  homeRouteFor,
  ITEM_ROLES,
  REPORT_ROLES,
  USER_MANAGEMENT_ROLES,
} from "@/lib/permissions"
import { useSession } from "@/hooks/use-session"
import { useTenantName } from "@/hooks/use-tenant"
import {
  Sidebar,
  useSidebar,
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
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

type NavItem = {
  title: string
  icon: ComponentType<IcosIconProps>
  /** Ausente enquanto a tela não existe — o item vira um botão desabilitado. */
  url?: string
  badge?: number
  /** Ausente = visível para qualquer perfil autenticado. */
  roles?: readonly UserRole[]
}

const NAV_ITEMS: NavItem[] = [
  { title: "Dashboard", icon: DashboardIcon, url: "/dashboard", roles: DASHBOARD_ROLES },
  { title: "APACs", icon: ApacsIcon, url: "/apacs", roles: APAC_ROLES },
  { title: "Pendências", icon: TriangleAlertIcon, url: "/pendencias", roles: APAC_ROLES },
  { title: "Usuários", icon: UsuariosIcon, url: "/usuarios", roles: USER_MANAGEMENT_ROLES },
  { title: "Almoxarifado", icon: AlmoxarifadoIcon, url: "/almoxarifado", roles: ITEM_ROLES },
  { title: "Documentos", icon: DocumentosIcon, url: "/documents", roles: DOCUMENT_ROLES },
  { title: "Relatórios", icon: RelatoriosIcon, url: "/relatorios", roles: REPORT_ROLES },
  { title: "Auditoria", icon: AuditoriaIcon, url: "/auditoria", roles: AUDIT_ROLES },
]

const SUPPORT_EMAIL = "italo.oliveira@wirgo.com.br"
// Abre o Gmail já com o destinatário preenchido (mailto depende de um cliente de e-mail configurado).
const SUPPORT_EMAIL_URL = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}`

const SUPPORT_WHATSAPP_LABEL = "+55 (83) 9379-4071"
const SUPPORT_WHATSAPP_MESSAGE = "Olá, gostaria de iniciar um atendimento de suporte."
const SUPPORT_WHATSAPP_URL = `https://wa.me/558393794071?text=${encodeURIComponent(SUPPORT_WHATSAPP_MESSAGE)}`

const APP_VERSION = "2.1.0"

const MODULE_BUTTON_CLASS =
  "h-16 gap-4 rounded-xl motion-safe:transition-[width,height,padding,transform,box-shadow,background-color] motion-safe:duration-100 motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 motion-safe:active:scale-[0.98] motion-safe:[&_svg]:transition-transform motion-safe:[&_svg]:duration-100 motion-safe:hover:[&_svg]:scale-110 motion-safe:active:[&_svg]:scale-95 px-4 text-base font-medium data-active:shadow-[0_0_0_1.5px_var(--info)] [&_svg]:size-8 group-data-[collapsible=icon]:h-9 group-data-[collapsible=icon]:gap-2 group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:[&_svg]:size-5"

function NavMenu({ items }: { items: readonly NavItem[] }) {
  const { setOpenMobile } = useSidebar()
  const { pathname } = useLocation()
  const { claims } = useSession()

  // Esconde o que o perfil não alcança. A API continua barrando com 403; isto só
  // evita oferecer um caminho que termina em "acesso negado".
  const visibleItems = items.filter(
    (item) => item.roles === undefined || (claims !== null && item.roles.includes(claims.role))
  )

  if (!visibleItems.length) return null
  return (
    <SidebarMenu className="gap-2 group-data-[collapsible=icon]:gap-1">
      {visibleItems.map((item) =>
        item.url ? (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton
              variant="outline"
              className={MODULE_BUTTON_CLASS}
              isActive={
                pathname.replace(/\/$/, "") === item.url ||
                (item.url !== "/laboratorio" && pathname.startsWith(item.url + "/"))
              }
              onClick={() => setOpenMobile(false)}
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
              <TooltipTrigger render={<SidebarMenuButton aria-disabled />}>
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

function LaboratoryMenu() {
  const { claims } = useSession()
  const { pathname } = useLocation()
  const { state, isMobile, setOpen, setOpenMobile } = useSidebar()
  const active = pathname.startsWith("/laboratorio")
  const [expanded, show] = useState(active)
  const visible = expanded && (isMobile || state === "expanded")
  const links = ["care", "agenda", "results", "stock"].flatMap((key) =>
    labSections.filter((x) => x.key === key && claims && x.roles.includes(claims.role))
  )
  if (!links.length) return null
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          variant="outline"
          className={MODULE_BUTTON_CLASS}
          tooltip="Laboratório"
          isActive={active}
          aria-expanded={visible}
          aria-controls="lab-submenu"
          onClick={() => {
            if (!isMobile && state === "collapsed") {
              setOpen(true)
              show(true)
            } else show(!expanded)
          }}
        >
          <LaboratorioIcon />
          <span>Laboratório</span>
          <ChevronDownIcon
            className={
              "ml-auto size-4! group-data-[collapsible=icon]:hidden motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out " +
              (visible ? "rotate-0" : "-rotate-90")
            }
          />
        </SidebarMenuButton>
        <div
          id="lab-submenu"
          inert={!visible}
          className={
            "grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-200 motion-safe:ease-out " +
            (visible ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")
          }
        >
          <div className="min-h-0 overflow-hidden">
            <SidebarMenuSub
              className={
                "mr-0 pr-0 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out " +
                (visible ? "translate-y-0" : "-translate-y-2")
              }
            >
              {links.map((x) => {
                const selected =
                  x.key === "care"
                    ? pathname.replace(/\/$/, "") === x.url || pathname.startsWith("/laboratorio/catalogo")
                    : pathname.startsWith(x.url)
                return (
                  <SidebarMenuSubItem key={x.key}>
                    <SidebarMenuSubButton
                      className="h-10 gap-2 rounded-xl data-active:bg-info/10 data-active:text-foreground"
                      isActive={selected}
                      render={<Link to={x.url} onClick={() => setOpenMobile(false)} />}
                    >
                      <x.icon className="size-5! shrink-0" />{" "}
                      <span>{x.key === "stock" ? "Almoxarifado" : x.title}</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                )
              })}
            </SidebarMenuSub>
          </div>
        </div>
      </SidebarMenuItem>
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
          <SidebarGroupContent className="grid gap-2 group-data-[collapsible=icon]:gap-1">
            <NavMenu items={NAV_ITEMS} />
            <LaboratoryMenu />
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
