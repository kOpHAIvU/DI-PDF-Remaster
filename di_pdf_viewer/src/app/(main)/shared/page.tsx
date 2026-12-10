import { LibraryRoute } from '~/components/LibraryRoute';
import { SharedView } from '~/views/Shared';

export default function SharedPage() {
  return (
    <LibraryRoute>
      <SharedView />
    </LibraryRoute>
  );
}
