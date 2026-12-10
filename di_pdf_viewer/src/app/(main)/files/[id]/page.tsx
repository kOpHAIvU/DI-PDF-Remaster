'use client';

import { useParams } from 'next/navigation';

import { LibraryRoute } from '~/components/LibraryRoute';
import { FilesView } from '~/views/Files';

export default function FolderPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <LibraryRoute>
      <FilesView key={id} folderId={id} />
    </LibraryRoute>
  );
}
