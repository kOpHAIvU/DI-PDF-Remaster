'use client';

import { SidebarInset, SidebarProvider } from '@vulh/dsys';

import Header from '~/components/Header';
import { useAuth } from '~/contexts/AuthContext';
import { LibraryProvider } from '~/contexts/LibraryContext';
import { NotificationsProvider } from '~/contexts/NotificationsContext';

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
      <>
        <Header />
        {/*
          Pinned to the viewport under the fixed 60 px header rather than sized from html → body → 100%: on phones that
          chain can resolve taller than the visible screen, and body hides overflow, so the page's bottom was cut off.
        */}
        <main className="fixed inset-x-0 top-[60px] bottom-0 overflow-y-auto">{children}</main>
      </>
    );
  }

  return (
    <LibraryProvider>
      <NotificationsProvider>
        {/* The `b` shortcut stays off: Ctrl B is bold in the viewer's text tools and the browser's bookmarks. */}
        <SidebarProvider keyboardShortcut={null} className="h-full min-h-0">
          <Header withLibrary />
          <AppSidebar />
          <SidebarInset className="mt-[60px] min-h-0 overflow-auto pb-14 md:pb-0">{children}</SidebarInset>
          <BottomBar />
        </SidebarProvider>
      </NotificationsProvider>
    </LibraryProvider>
  );
}

export default DashBoardLayout;
