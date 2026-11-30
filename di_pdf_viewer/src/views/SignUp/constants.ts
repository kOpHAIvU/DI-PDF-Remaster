import { SignUpForm } from './types';

export const GMAIL_USED_ERROR = 'Gmail has been used.';

export const TOO_MANY_REQUESTS = 429;

export const EMPTY_FORM: SignUpForm = { fullName: '', email: '', password: '', confirmPassword: '' };
