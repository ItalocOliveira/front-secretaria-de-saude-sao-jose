import { createBrowserRouter, Navigate } from "react-router"

import {
  APAC_REVIEW_ROLES,
  APAC_ROLES,
  AUDIT_ROLES,
  DASHBOARD_ROLES,
  DOCUMENT_ROLES,
  HEALTH_AGENT_MANAGE_ROLES,
  PATIENT_RECORD_ROLES,
  ITEM_ROLES,
  LABORATORY_CONFIG_ROLES,
  LABORATORY_ORDER_ONLY_ROLES,
  LABORATORY_ROLES,
  LABORATORY_STOCK_ROLES,
  PRONTUARIO_GUIDE_ROLES,
  PRONTUARIO_ROLES,
  REPORT_ROLES,
  RETURN_RECEPTION_ROLES,
  USER_MANAGEMENT_ROLES,
  VACCINATION_ROLES,
} from "@/lib/permissions"
import { HomeRedirect } from "@/components/auth/home-redirect"
import { RequireAuth } from "@/components/auth/require-auth"
import { RequireRole } from "@/components/auth/require-role"
import { RouteErrorBoundary } from "@/components/error-boundary"
import { AppShell } from "@/components/layout/app-shell"
import { ApacsPage } from "@/pages/apacs-page"
import { ProntuarioGuidePage } from "@/pages/prontuario-guide-page"
import { AuditPage } from "@/pages/audit-page"
import { DashboardPage } from "@/pages/dashboard-page"
import { DocumentsPage } from "@/pages/documents-page"
import { HealthUnitsPage } from "@/pages/health-units-page"
import { NewPatientPage } from "@/pages/new-patient-page"
import { HealthAgentsPage } from "@/pages/health-agents-page"
import { ItensPage } from "@/pages/itens-page"
import { LaboratoryPage } from "@/pages/laboratory-page"
import { LoginPage } from "@/pages/login-page"
import { NewUserPage } from "@/pages/new-user-page"
import { ProfilePage } from "@/pages/profile-page"
import { ProntuarioPage } from "@/pages/prontuario-page"
import { DoctorReviewsTab } from "@/components/prontuario/doctor-reviews-tab"
import { ExamsTab } from "@/components/prontuario/exams-tab"
import { PatientsTab } from "@/components/prontuario/patients-tab"
import { ApacReviewsPage } from "@/pages/apac-reviews-page"
import { ProntuarioIndexRedirect } from "@/components/prontuario/prontuario-index-redirect"
import { LabOrderRequestPage } from "@/pages/lab-order-request-page"
import { ReturnsTab } from "@/components/prontuario/returns-tab"
import { ReturnsPage } from "@/pages/returns-page"
import { ReportsPage } from "@/pages/reports-page"
import { UsersPage } from "@/pages/users-page"
import { VaccinationPage } from "@/pages/vaccination-page"
import { AgendaTab } from "@/components/vaccination/agenda-tab"
import { CalendarTab } from "@/components/vaccination/calendar-tab"
import { ChildrenTab } from "@/components/vaccination/children-tab"
import { ProfessionalsTab } from "@/components/vaccination/professionals-tab"
import { CatalogTab } from "@/components/laboratory/catalog-tab"
import { LaboratoryAgendaTab } from "@/components/laboratory/agenda-tab"
import { LaboratoryIndexRedirect } from "@/components/laboratory/laboratory-index-redirect"
import { OrdersTab } from "@/components/laboratory/orders-tab"
import { InventoryTab } from "@/components/laboratory/inventory-tab"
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
              // Cada área tem seu boundary: o erro renderiza dentro do `Outlet`,
              // então sidebar e navegação continuam de pé.
              // Perfil do próprio usuário: qualquer cargo, sem guarda de role e sem item na sidebar
              // (o acesso é pelo `UserMenu`, no canto superior direito).
              { path: "/perfil", element: <ProfilePage />, errorElement: <RouteErrorBoundary /> },
              { path: "/perfil/atividade", element: <ProfilePage />, errorElement: <RouteErrorBoundary /> },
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
                element: <RequireRole allowed={HEALTH_AGENT_MANAGE_ROLES} />,
                children: [
                  { path: "/acs", element: <HealthAgentsPage />, errorElement: <RouteErrorBoundary /> },
                  { path: "/unidades", element: <HealthUnitsPage />, errorElement: <RouteErrorBoundary /> },
                ],
              },
              {
                element: <RequireRole allowed={PATIENT_RECORD_ROLES} />,
                children: [
                  { path: "/pacientes/novo", element: <NewPatientPage />, errorElement: <RouteErrorBoundary /> },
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
                element: <RequireRole allowed={PRONTUARIO_GUIDE_ROLES} />,
                children: [{ path: "/guia", element: <ProntuarioGuidePage />, errorElement: <RouteErrorBoundary /> }],
              },
              {
                element: <RequireRole allowed={APAC_REVIEW_ROLES} />,
                children: [
                  { path: "/apacs/pendencias", element: <ApacReviewsPage />, errorElement: <RouteErrorBoundary /> },
                ],
              },
              {
                // Médico e recepção; as páginas só do médico têm a própria guarda.
                element: <RequireRole allowed={[...PRONTUARIO_ROLES, ...RETURN_RECEPTION_ROLES]} />,
                children: [
                  {
                    path: "/prontuario",
                    element: <ProntuarioPage />,
                    errorElement: <RouteErrorBoundary />,
                    children: [
                      { index: true, element: <ProntuarioIndexRedirect /> },
                      {
                        element: <RequireRole allowed={PRONTUARIO_ROLES} />,
                        children: [
                          { path: "exames", element: <ExamsTab /> },
                          { path: "pacientes", element: <PatientsTab /> },
                          { path: "pendencias", element: <DoctorReviewsTab /> },
                        ],
                      },
                      { path: "retornos", element: <ReturnsTab /> },
                    ],
                  },
                ],
              },
              {
                element: <RequireRole allowed={RETURN_RECEPTION_ROLES} />,
                children: [
                  { path: "/prontuario/agendamentos", element: <ReturnsPage />, errorElement: <RouteErrorBoundary /> },
                  // Endereço antigo, de quando a tela era um módulo à parte.
                  { path: "/retornos", element: <Navigate to="/prontuario/agendamentos" replace /> },
                ],
              },
              {
                element: <RequireRole allowed={LABORATORY_ORDER_ONLY_ROLES} />,
                children: [
                  { path: "/pedido-de-exames", element: <LabOrderRequestPage />, errorElement: <RouteErrorBoundary /> },
                ],
              },
              {
                element: <RequireRole allowed={LABORATORY_ROLES} />,
                children: [
                  {
                    path: "/laboratorio",
                    element: <LaboratoryPage />,
                    errorElement: <RouteErrorBoundary />,
                    children: [
                      { index: true, element: <LaboratoryIndexRedirect /> },
                      { path: "fichas", element: <OrdersTab view="fichas" /> },
                      { path: "agendamentos", element: <LaboratoryAgendaTab /> },
                      { path: "laudos", element: <OrdersTab view="laudos" /> },
                      // Endereço antigo da tela.
                      { path: "resultados", element: <Navigate to="../laudos" replace /> },
                      {
                        element: <RequireRole allowed={LABORATORY_CONFIG_ROLES} />,
                        children: [{ path: "catalogo", element: <CatalogTab /> }],
                      },
                      {
                        element: <RequireRole allowed={LABORATORY_STOCK_ROLES} />,
                        children: [{ path: "almoxarifado", element: <InventoryTab /> }],
                      },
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
