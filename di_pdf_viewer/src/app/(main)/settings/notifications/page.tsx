import { LibraryRoute } from '~/components/LibraryRoute';
import { NotificationSettingsView } from '~/views/NotificationSettings';

export default function NotificationSettingsPage() {
  return (
    <LibraryRoute>
      <NotificationSettingsView />
    </LibraryRoute>
  );
}
