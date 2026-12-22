import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { ReactNode } from 'react';

export interface AuthMessageProps {
  icon: IconDefinition;
  title: string;
  description: ReactNode;
  children: ReactNode;
}
