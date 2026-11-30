import { ReactNode } from 'react';

import AuthLayout from '~/layout/AuthLayout';

export default function AuthFormLayout({ children }: { children: ReactNode }) {
  return <AuthLayout>{children}</AuthLayout>;
}
