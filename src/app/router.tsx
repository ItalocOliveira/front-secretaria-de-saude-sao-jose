import { labSections } from "@/lib/lab-navigation"
import { LabPage } from "@/pages/lazy-lab-page"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { createBrowserRouter } from "react-router"

import {
  APAC_ROLES,
  AUDIT_ROLES,
  DASHBOARD_ROLES,
  DOCUMENT_ROLES,
  ITEM_ROLES,
  REPORT_ROLES,
  USER_MANAGEMENT_ROLES,
  VACCINATION_ROLES,
} from "@/lib/permissions"
import { HomeRedirect } from "@/components/auth/home-redirect"
import { RequireAuth } from "@/components/auth/require-auth"
import { RequireRole } from "@/components/auth/require-role"
import { RouteErrorBoundary } from "@/components/error-boundary"
import { AppShell } from "@/components/layout/app-shell"
import { ApacsPage } from "@/pages/apacs-page"
import { AuditPage } from "@/pages/audit-page"
import { DashboardPage } from "@/pages/dashboard-page"
import { DocumentsPage } from "@/pages/documents-page"
import { ItensPage } from "@/pages/itens-page"
import { LoginPage } from "@/pages/login-page"
import { NewUserPage } from "@/pages/new-user-page"
import { ReportsPage } from "@/pages/reports-page"
import { UsersPage } from "@/pages/users-page"
import { VaccinationPage } from "@/pages/vaccination-page"
import { AgendaTab } from "@/components/vaccination/agenda-tab"
import { CalendarTab } from "@/components/vaccination/calendar-tab"
import { ChildrenTab } from "@/components/vaccination/children-tab"
import { ProfessionalsTab } from "@/components/vaccination/professionals-tab"
import { VaccinationIndexRedirect } from "@/components/vaccination/vaccination-index-redirect"

export const router = createBrowserRouter([
  {
    // Rota sem `path`, só para ancorar o boundary: qualquer erro de descendente
    // que não tenha um `errorElement` mais próximo para aqui.
    errorElement: <RouteErrorBoundary />,
    children: [
      { path: "/login", element: <LoginPage /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              ...labSections.map((section) => ({
                element: <RequireRole allowed={section.roles} />,
                children: [
                  {
                    path: section.url,
                    element: (
                      <Suspense fallback={<Skeleton className="m-6 h-48" />}>
                        <LabPage key={section.key} section={section} />
                      </Suspense>
                    ),
                    errorElement: <RouteErrorBoundary />,
                  },
                ],
              })),
              // Cada área tem seu boundary: o erro renderiza dentro do `Outlet`,
              // então sidebar e navegação continuam de pé.
              {
                element: <RequireRole allowed={DASHBOARD_ROLES} />,
                children: [{ path: "/dashboard", element: <DashboardPage />, errorElement: <RouteErrorBoundary /> }],
              },
              {
                element: <RequireRole allowed={AUDIT_ROLES} />,
                children: [{ path: "/auditoria", element: <AuditPage />, errorElement: <RouteErrorBoundary /> }],
              },
              {
                element: <RequireRole allowed={APAC_ROLES} />,
                children: [{ path: "/apacs", element: <ApacsPage />, errorElement: <RouteErrorBoundary /> }],
              },
              {
                element: <RequireRole allowed={USER_MANAGEMENT_ROLES} />,
                children: [
                  { path: "/usuarios", element: <UsersPage />, errorElement: <RouteErrorBoundary /> },
                  { path: "/usuarios/novo", element: <NewUserPage />, errorElement: <RouteErrorBoundary /> },
                ],
              },
              {
                element: <RequireRole allowed={VACCINATION_ROLES} />,
                children: [
                  {
                    path: "/vacinacao",
                    element: <VaccinationPage />,
                    errorElement: <RouteErrorBoundary />,
                    children: [
                      { index: true, element: <VaccinationIndexRedirect /> },
                      { path: "criancas", element: <ChildrenTab /> },
                      { path: "agenda", element: <AgendaTab /> },
                      { path: "profissionais", element: <ProfessionalsTab /> },
                      { path: "calendario", element: <CalendarTab /> },
                    ],
                  },
                ],
              },
              {
                element: <RequireRole allowed={ITEM_ROLES} />,
                children: [{ path: "/almoxarifado", element: <ItensPage />, errorElement: <RouteErrorBoundary /> }],
              },
              {
                element: <RequireRole allowed={DOCUMENT_ROLES} />,
                children: [{ path: "/documents", element: <DocumentsPage />, errorElement: <RouteErrorBoundary /> }],
              },
              {
                element: <RequireRole allowed={REPORT_ROLES} />,
                children: [{ path: "/relatorios", element: <ReportsPage />, errorElement: <RouteErrorBoundary /> }],
              },
            ],
          },
        ],
      },
      // Não existe home única: cada perfil enxerga uma área diferente.
      { path: "*", element: <HomeRedirect /> },
    ],
  },
])
