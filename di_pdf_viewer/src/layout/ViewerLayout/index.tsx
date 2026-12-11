'use client';

import { SidebarInset, SidebarProvider } from '@vulh/dsys';

import { useAuth } from '~/contexts/AuthContext';
import { LibraryProvider } from '~/contexts/LibraryContext';
import { NotificationsProvider } from '~/contexts/NotificationsContext';
import { AppSidebar } from '~/layout/DashBoardLayout/AppSidebar';

import { ViewerLayoutProps } from './types';

/**
 * The viewer, full window. Signed-in users get the library sidebar beside it (a `Sheet` on phones), toggled from the
 * viewer header; guests on a share link get the viewer alone.
 */
function ViewerLayout({ children }: ViewerLayoutProps) {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) return <div className="h-dvh">{children}</div>;

  return (
    <LibraryProvider>
      <NotificationsProvider>
        {/* The `b` shortcut stays off: Ctrl B is bold in the viewer's text tools. */}
        <SidebarProvider keyboardShortcut={null} className="h-dvh min-h-0">
          <AppSidebar fullHeight />
          <SidebarInset className="min-h-0 min-w-0 overflow-hidden">{children}</SidebarInset>
        </SidebarProvider>
      </NotificationsProvider>
    </LibraryProvider>
  );
}

export default ViewerLayout;
