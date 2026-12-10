'use client';

import { SidebarInset, SidebarProvider } from '@vulh/dsys';

import Header from '~/components/Header';
import { useAuth } from '~/contexts/AuthContext';
import { LibraryProvider } from '~/contexts/LibraryContext';

import { AppSidebar } from './AppSidebar';
import { BottomBar } from './BottomBar';
import { DashBoardLayoutProps } from './types';

/**
 * Header + content. Signed-in users also get the library shell: sidebar (a `Sheet` on phones), the phone bottom bar
 * and the shared library state (`LibraryProvider`). Auth/profile state comes from `AuthProvider`.
 */
function DashBoardLayout({ children }: DashBoardLayoutProps) {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return (
      <div className="flex h-full flex-col">
        <Header />
        <main className="mt-[60px] flex-1 overflow-auto">{children}</main>
      </div>
    );
  }

  return (
    <LibraryProvider>
      {/* The `b` shortcut stays off: Ctrl B is bold in the viewer's text tools and the browser's bookmarks. */}
      <SidebarProvider keyboardShortcut={null} className="h-full min-h-0">
        <Header withLibrary />
        <AppSidebar />
        <SidebarInset className="mt-[60px] min-h-0 overflow-auto pb-14 md:pb-0">{children}</SidebarInset>
        <BottomBar />
      </SidebarProvider>
    </LibraryProvider>
  );
}

export default DashBoardLayout;
