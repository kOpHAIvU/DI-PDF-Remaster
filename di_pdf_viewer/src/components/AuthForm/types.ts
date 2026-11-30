import { InputGroupInput } from '@vulh/dsys';
import { ComponentProps, ReactNode } from 'react';

export type InputProps = ComponentProps<typeof InputGroupInput>;

export interface FormFieldProps extends Omit<InputProps, 'id'> {
  id: string;
  label: ReactNode;
  /** Already-translated error message; field is highlighted when set. */
  error?: string | null;
  /** Renders a show/hide toggle and switches the input type. */
  isPassword?: boolean;
}
