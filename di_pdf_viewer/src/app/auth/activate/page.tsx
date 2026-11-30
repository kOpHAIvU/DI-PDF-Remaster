import { Suspense } from 'react';

import EmptyLayout from '~/layout/EmptyLayout';
import Active from '~/views/Active';

export default function ActivatePage() {
  return (
    <EmptyLayout>
      <Suspense>
        <Active />
      </Suspense>
    </EmptyLayout>
  );
}
