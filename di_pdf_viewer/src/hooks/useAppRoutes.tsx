import { ComponentType, ReactNode, useMemo } from 'react';
import { Route } from 'react-router-dom';

import { ROUTES } from '~/constants/routes';
import AuthLayout from '~/layout/AuthLayout';
import DashBoardLayout from '~/layout/DashBoardLayout';
import EmptyLayout from '~/layout/EmptyLayout';
import Active from '~/pages/Active';
import DashBoard from '~/pages/DashBoard';
import PdfViewer from '~/pages/PdfViewer';
import SignIn from '~/pages/SignIn';
import SignUp from '~/pages/SignUp';

type LayoutType = ComponentType<{ children: ReactNode }>;

export interface AppRouteDefinition {
  path: string;
  Component: ComponentType;
  layout: LayoutType;
}

const publicRouteDefinitions: AppRouteDefinition[] = [
  { path: ROUTES.HOME, Component: DashBoard, layout: DashBoardLayout },
  { path: ROUTES.AUTH.SIGN_IN, Component: SignIn, layout: AuthLayout },
  { path: ROUTES.AUTH.SIGN_UP, Component: SignUp, layout: AuthLayout },
  { path: ROUTES.AUTH.ACTIVATE, Component: Active, layout: EmptyLayout },
  { path: ROUTES.FILE.PATTERN, Component: PdfViewer, layout: DashBoardLayout },
];

const privateRouteDefinitions: AppRouteDefinition[] = [];

function renderAppRoute(route: AppRouteDefinition, defaultLayout: LayoutType) {
  const Page = route.Component;
  const Layout = route.layout ?? defaultLayout;

  return (
    <Route
      key={route.path}
      path={route.path}
      element={
        <Layout>
          <Page />
        </Layout>
      }
    />
  );
}

export function useAppRoutes(defaultLayout: LayoutType = DashBoardLayout) {
  return useMemo(
    () => ({
      publicRoutes: publicRouteDefinitions.map((route) => renderAppRoute(route, defaultLayout)),
      privateRoutes: privateRouteDefinitions.map((route) => renderAppRoute(route, defaultLayout)),
    }),
    [defaultLayout],
  );
}

export { publicRouteDefinitions, privateRouteDefinitions };
