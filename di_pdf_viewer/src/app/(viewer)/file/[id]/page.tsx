import { Suspense } from 'react';

import { STATIC_ROUTE_ID } from '~/constants/routes';
import PdfViewer from '~/views/PdfViewer';

/** The static export builds one viewer page; CloudFront serves it for every file id (see `STATIC_ROUTE_ID`). */
export function generateStaticParams() {
  return [{ id: STATIC_ROUTE_ID }];
}

export default function FilePage() {
  return (
    <Suspense>
      <PdfViewer />
    </Suspense>
  );
}
