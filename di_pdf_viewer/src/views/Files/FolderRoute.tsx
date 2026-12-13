'use client';

import { LibraryRoute } from '~/components/LibraryRoute';
import { useRouteId } from '~/hooks/useRouteId';

import { FilesView } from '.';

/** A folder (`/files/<id>`): the client half of its page, which stays a Server Component for `generateStaticParams`. */
export function FolderRoute() {
  const id = useRouteId();
  return (
    <LibraryRoute>
      <FilesView key={id} folderId={id} />
    </LibraryRoute>
  );
}
