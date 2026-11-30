'use client';

import { ReactNode } from 'react';

import Header from '~/components/Header';

/** Header + scrollable content. Auth/profile state comes from `AuthProvider` (see App.tsx). */
function DashBoardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <Header />
      <main className="mt-[60px] flex-1 overflow-auto">{children}</main>
    </div>
  );
}

export default DashBoardLayout;
