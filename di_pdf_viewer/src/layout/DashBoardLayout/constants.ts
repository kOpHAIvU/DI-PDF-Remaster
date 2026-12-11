import {
  faClock,
  faFolder,
  faMagnifyingGlass,
  faStar,
  faTrashCan,
  faUserGroup,
} from '@fortawesome/free-solid-svg-icons';

import { ROUTES } from '~/constants/routes';

import { NavItem } from './types';

/** Sidebar group 1 (design spec 4). `match` decides the active item from the path. */
export const NAV_ITEMS: NavItem[] = [
  { key: 'recent', href: ROUTES.HOME, icon: faClock, labelKey: 'nav.recent', match: (path) => path === ROUTES.HOME },
  {
    key: 'files',
    href: ROUTES.FILES,
    icon: faFolder,
    labelKey: 'nav.myFiles',
    countKey: 'myFiles',
    match: (path) => path === ROUTES.FILES || path.startsWith(`${ROUTES.FILES}/`),
  },
  {
    key: 'shared',
    href: ROUTES.SHARED,
    icon: faUserGroup,
    labelKey: 'nav.sharedWithMe',
    countKey: 'shared',
    match: (path) => path === ROUTES.SHARED,
  },
  {
    key: 'starred',
    href: ROUTES.STARRED,
    icon: faStar,
    labelKey: 'nav.starred',
    countKey: 'starred',
    match: (path) => path === ROUTES.STARRED,
  },
  {
    key: 'trash',
    href: ROUTES.TRASH,
    icon: faTrashCan,
    labelKey: 'nav.trash',
    countKey: 'trash',
    match: (path) => path === ROUTES.TRASH,
  },
];

/** Phone bottom bar: Recent, My documents, Search, Trash (Shared and Starred stay in the sidebar sheet). */
export const BOTTOM_BAR_ITEMS: NavItem[] = [
  NAV_ITEMS[0],
  NAV_ITEMS[1],
  {
    key: 'search',
    href: ROUTES.SEARCH,
    icon: faMagnifyingGlass,
    labelKey: 'search.open',
    match: (path) => path === ROUTES.SEARCH,
  },
  NAV_ITEMS[4],
];

/** Past this a badge reads "999+", so it stays narrow. */
export const NAV_COUNT_MAX = 999;

/** Header height; the sidebar starts below it. */
export const HEADER_HEIGHT_PX = 60;
