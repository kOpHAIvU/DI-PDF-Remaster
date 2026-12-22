import { faEarthAsia, faEye, faLock, faPen } from '@fortawesome/free-solid-svg-icons';

import { ACCESS } from '~/services/types';

export const SEARCH_DEBOUNCE_MS = 300;

export const MAX_SEARCH_RESULTS = 8;

export const SHARE_TOAST_MS = 4000;

export const UNDO_TOAST_MS = 5000;

export const AVATAR_STACK_SIZE = 3;

export const ROLE_OPTIONS = [
  { value: ACCESS.EDIT, labelKey: 'sharing.role.edit', descriptionKey: 'sharing.role.editDescription' },
  { value: ACCESS.VIEW, labelKey: 'sharing.role.view', descriptionKey: 'sharing.role.viewDescription' },
] as const;

export const GENERAL_ACCESS_OPTIONS = [
  {
    value: 'restricted',
    icon: faLock,
    labelKey: 'sharing.restricted',
    descriptionKey: 'sharing.restrictedDescription',
    iconClassName: 'bg-muted text-muted-foreground',
  },
  {
    value: 'anyone',
    icon: faEarthAsia,
    labelKey: 'sharing.anyone',
    descriptionKey: 'sharing.anyoneDescription',
    iconClassName: 'bg-primary/12 text-primary',
  },
] as const;

export const LINK_OPTIONS = [
  {
    value: ACCESS.VIEW,
    icon: faEye,
    labelKey: 'sharing.viewerLink',
    helpKey: 'sharing.viewerLinkHelp',
    copiedKey: 'sharing.toast.copiedViewer',
  },
  {
    value: ACCESS.EDIT,
    icon: faPen,
    labelKey: 'sharing.editorLink',
    helpKey: 'sharing.editorLinkHelp',
    copiedKey: 'sharing.toast.copiedEditor',
  },
] as const;
