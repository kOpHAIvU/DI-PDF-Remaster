import { LibraryRoute } from '~/components/LibraryRoute';
import { FilesView } from '~/views/Files';

export default function FilesPage() {
  return (
    <LibraryRoute>
      <FilesView folderId={null} />
    </LibraryRoute>
  );
}
