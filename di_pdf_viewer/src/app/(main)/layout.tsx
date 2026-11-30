import { ReactNode } from 'react';

import DashBoardLayout from '~/layout/DashBoardLayout';

export default function MainLayout({ children }: { children: ReactNode }) {
  return <DashBoardLayout>{children}</DashBoardLayout>;
}
