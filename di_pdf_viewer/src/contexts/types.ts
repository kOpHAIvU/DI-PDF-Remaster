import { THEMES } from '~/constants/theme';
import type {
  AppNotification,
  FolderColor,
  FolderNode,
  LibraryCounts,
  LibraryItem,
  NotificationReadEvent,
  StorageUsage,
} from '~/services/types';

/** The theme actually on screen: `system` resolved against the OS setting. */
export type ResolvedTheme = THEMES.LIGHT | THEMES.DARK;

export interface ThemeContextValue {
  /** The user's choice, including `system`. */
  theme: THEMES;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: THEMES) => void;
}

/** What a Move dialog is moving. */
export interface MoveRequest {
  files: Pick<LibraryItem, 'fileId' | 'fileName' | 'folderId'>[];
  folders: FolderNode[];
}

/**
 * Library state and actions shared by the sidebar, the header search and every Dashboard page: uploads, the folder
 * tree, moves, stars and Trash, each with its toast and Undo.
 */
export interface LibraryContextValue {
  folders: FolderNode[];
  foldersLoaded: boolean;
  /** The folder My documents is showing; uploads and "New folder" go there. `null`: the root or another page. */
  currentFolderId: string | null;
  setCurrentFolderId: (folderId: string | null) => void;
  /** The query of the results page while it is open: the header search box shows it and the palette starts from it. */
  searchQuery: string;
  /** Sidebar badges; null until loaded or when the request failed (badges are hidden then). */
  counts: LibraryCounts | null;
  setSearchQuery: (q: string) => void;
  /** Whether the header's search palette is open: `Ctrl K` and the first-visit checklist open it. */
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  /** Changes after anything that can change a list; pages reload when it does. */
  version: number;
  /** Something changed outside these actions (share dialog, rename): reload lists, folders and storage. */
  notifyChanged: () => void;
  storage: StorageUsage | null;
  isUploading: boolean;
  upload: (file: File) => void;
  openFilePicker: () => void;
  openDrivePicker: () => void;
  openNewFolder: (parentId?: string | null) => void;
  openRenameFolder: (folder: FolderNode) => void;
  setFolderColor: (folder: FolderNode, color: FolderColor) => Promise<void>;
  openMove: (request: MoveRequest) => void;
  /** Opens Merge PDFs with these files (the selection), or empty. */
  openMerge: (files?: LibraryItem[]) => void;
  /** Moves without the dialog (drag and drop). */
  moveTo: (request: MoveRequest, targetFolderId: string | null) => Promise<void>;
  trashFiles: (rows: Pick<LibraryItem, 'fileId' | 'fileName'>[]) => Promise<void>;
  trashFolder: (folder: FolderNode) => Promise<void>;
  toggleStar: (row: Pick<LibraryItem, 'fileId' | 'starred'>) => Promise<void>;
  /** Whether a file is starred, including changes made on this page before the list reloads. */
  isStarred: (row: Pick<LibraryItem, 'fileId' | 'starred'>) => boolean;
}

/** What the notification socket tells the lists that are open. */
export type NotificationEvent =
  { kind: 'new'; notification: AppNotification } | ({ kind: 'read' } & NotificationReadEvent) | { kind: 'reconnected' };

export type NotificationListener = (event: NotificationEvent) => void;

/** Unread count and live events for the bell, the dropdown and the Notifications page (one socket for all). */
export interface NotificationsContextValue {
  unreadCount: number;
  /** Listens to new and read notifications; returns the unsubscribe function. */
  subscribe: (listener: NotificationListener) => () => void;
  /** Whether the dropdown (or the phone drawer) is open: new ones then show there, without a toast. */
  setPanelOpen: (open: boolean) => void;
  /** Marks it read (if unread) and goes where it points. */
  open: (notification: AppNotification) => void;
}
