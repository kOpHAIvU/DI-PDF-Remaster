export interface SignUpForm {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export type FieldErrors = Partial<Record<keyof SignUpForm, string | null>>;
