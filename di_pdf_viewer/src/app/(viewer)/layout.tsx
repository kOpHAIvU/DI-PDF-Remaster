import { ReactNode } from 'react';

import ViewerLayout from '~/layout/ViewerLayout';

export default function ViewerRouteLayout({ children }: { children: ReactNode }) {
  return <ViewerLayout>{children}</ViewerLayout>;
}
