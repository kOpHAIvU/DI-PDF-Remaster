import { ReactNode } from 'react';

import { UserSummary } from '~/services/types';

export interface UserInfoRowProps {
  user: UserSummary | null;
  /** Right-aligned content: owner badge, access select, … */
  trailing?: ReactNode;
  className?: string;
}
