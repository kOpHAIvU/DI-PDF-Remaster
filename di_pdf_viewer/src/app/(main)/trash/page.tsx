import { LibraryRoute } from '~/components/LibraryRoute';
import { TrashView } from '~/views/Trash';

export default function TrashPage() {
  return (
    <LibraryRoute>
      <TrashView />
    </LibraryRoute>
  );
}
