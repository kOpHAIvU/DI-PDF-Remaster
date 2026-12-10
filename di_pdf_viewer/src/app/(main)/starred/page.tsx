import { LibraryRoute } from '~/components/LibraryRoute';
import { StarredView } from '~/views/Starred';

export default function StarredPage() {
  return (
    <LibraryRoute>
      <StarredView />
    </LibraryRoute>
  );
}
