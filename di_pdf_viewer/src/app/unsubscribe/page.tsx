import { Suspense } from 'react';

import EmptyLayout from '~/layout/EmptyLayout';
import { UnsubscribeView } from '~/views/Unsubscribe';

export default function UnsubscribePage() {
  return (
    <EmptyLayout>
      <Suspense>
        <UnsubscribeView />
      </Suspense>
    </EmptyLayout>
  );
}
