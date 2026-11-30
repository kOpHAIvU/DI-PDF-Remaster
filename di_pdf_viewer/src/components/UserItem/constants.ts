import { ACCESS } from '~/services/types';

export const ACCESS_OPTIONS = [
  { value: ACCESS.EDIT, labelKey: 'sharing.access.edit' },
  { value: ACCESS.VIEW, labelKey: 'sharing.access.view' },
  { value: ACCESS.REMOVE, labelKey: 'sharing.access.remove' },
] as const;
