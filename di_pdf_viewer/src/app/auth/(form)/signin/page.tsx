import { Suspense } from 'react';

import SignIn from '~/views/SignIn';

export default function SignInPage() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
