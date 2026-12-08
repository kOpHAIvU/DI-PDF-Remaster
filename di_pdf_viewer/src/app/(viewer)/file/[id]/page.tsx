import { Suspense } from 'react';

import PdfViewer from '~/views/PdfViewer';

export default function FilePage() {
  return (
    <Suspense>
      <PdfViewer />
    </Suspense>
  );
}
