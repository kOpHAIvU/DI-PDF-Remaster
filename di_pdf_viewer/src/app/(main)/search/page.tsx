import { LibraryRoute } from '~/components/LibraryRoute';
import { SearchView } from '~/views/Search';

export default function SearchPage() {
  return (
    <LibraryRoute>
      <SearchView />
    </LibraryRoute>
  );
}
