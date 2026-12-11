import { LibraryRoute } from '~/components/LibraryRoute';
import { NotificationsView } from '~/views/Notifications';

export default function NotificationsPage() {
  return (
    <LibraryRoute>
      <NotificationsView />
    </LibraryRoute>
  );
}
