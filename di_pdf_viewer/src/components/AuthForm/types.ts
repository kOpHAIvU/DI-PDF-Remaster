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
  /**
   * Controlled show/hide state, for forms with two password fields (password + confirm) whose toggles must stay
   * in sync. Leave both unset to let the field keep its own state.
   */
  passwordVisible?: boolean;
  onPasswordVisibleChange?: (visible: boolean) => void;
  /** Shown at the end of the label row, e.g. "Forgot password?" (it sits between the label and the input in tab order). */
  labelAction?: ReactNode;
}

export interface GoogleAuthButtonProps {
  /** Blocks the button while the email form is submitting. */
  disabled?: boolean;
}

export interface AuthHeadingProps {
  title: ReactNode;
  subtitle?: ReactNode;
}

export interface AuthAlertProps {
  variant?: 'destructive' | 'warning';
  /** Bold first line; `children` becomes the description under it. */
  title?: ReactNode;
  children: ReactNode;
}
