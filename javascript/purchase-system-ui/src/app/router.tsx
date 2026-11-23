import { createBrowserRouter, Navigate } from 'react-router'
import { AccountLayout } from '@/features/account/layout/AccountLayout'
import { AccountNotificationsPage } from '@/features/account/pages/AccountNotificationsPage'
import { AccountProfilePage } from '@/features/account/pages/AccountProfilePage'
import { AccountSecurityPage } from '@/features/account/pages/AccountSecurityPage'
import { AccountSessionsPage } from '@/features/account/pages/AccountSessionsPage'
import { AccountSettingsPage } from '@/features/account/pages/AccountSettingsPage'
import { AccountSignaturePage } from '@/features/account/pages/AccountSignaturePage'
import { AuditLogPage } from '@/features/audit/pages/AuditLogPage'
import { IssuesPage } from '@/features/issue/pages/IssuesPage'
import { NotificationsPage } from '@/features/notification/pages/NotificationsPage'
import { ChangePasswordPage } from '@/features/identity/pages/ChangePasswordPage'
import { DelegationsPage } from '@/features/identity/pages/DelegationsPage'
import { RolesPage } from '@/features/identity/pages/RolesPage'
import { SignInPage } from '@/features/identity/pages/SignInPage'
import { UsersPage } from '@/features/identity/pages/UsersPage'
import { CalendarPage } from '@/features/organization/pages/CalendarPage'
import { DepartmentsPage } from '@/features/organization/pages/DepartmentsPage'
import { OrganizationPage } from '@/features/organization/pages/OrganizationPage'
import { PositionTypesPage } from '@/features/organization/pages/PositionTypesPage'
import { BudgetsPage } from '@/features/budget/pages/BudgetsPage'
import { PlanPage } from '@/features/planning/pages/PlanPage'
import { PurchaseDetailPage } from '@/features/procurement/pages/PurchaseDetailPage'
import { PurchasesPage } from '@/features/procurement/pages/PurchasesPage'
import { DashboardPage } from '@/features/reporting/pages/DashboardPage'
import { ReportsPage } from '@/features/reporting/pages/ReportsPage'
import { AuthLayout } from '@/layout/AuthLayout'
import { DashboardLayout } from '@/layout/DashboardLayout'
import { NotFoundPage } from './NotFoundPage'

export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      { path: '/sign-in', element: <SignInPage /> },
      { path: '/change-password', element: <ChangePasswordPage /> },
    ],
  },
  {
    element: <DashboardLayout />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/planning', element: <PlanPage /> },
      { path: '/procurement', element: <PurchasesPage /> },
      { path: '/purchases/:number', element: <PurchaseDetailPage /> },
      { path: '/issues', element: <IssuesPage /> },
      { path: '/budgets', element: <BudgetsPage /> },
      { path: '/reports', element: <ReportsPage /> },
      { path: '/audit', element: <AuditLogPage /> },
      { path: '/notifications', element: <NotificationsPage /> },
      { path: '/organization', element: <OrganizationPage /> },
      { path: '/departments', element: <DepartmentsPage /> },
      { path: '/position-types', element: <PositionTypesPage /> },
      { path: '/calendar', element: <CalendarPage /> },
      { path: '/users', element: <UsersPage /> },
      { path: '/roles', element: <RolesPage /> },
      { path: '/delegations', element: <DelegationsPage /> },
      { path: '/profile', element: <Navigate to="/account/profile" replace /> },
      {
        path: '/account',
        element: <AccountLayout />,
        children: [
          { index: true, element: <Navigate to="/account/profile" replace /> },
          { path: 'profile', element: <AccountProfilePage /> },
          { path: 'security', element: <AccountSecurityPage /> },
          { path: 'sessions', element: <AccountSessionsPage /> },
          { path: 'notifications', element: <AccountNotificationsPage /> },
          { path: 'signature', element: <AccountSignaturePage /> },
          { path: 'settings', element: <AccountSettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
