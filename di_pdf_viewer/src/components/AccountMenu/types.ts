export interface AccountMenuProps {
  /** Shows "Keyboard shortcuts" in the menu; omitted on pages without shortcuts (the dashboard). */
  onShowShortcuts?: () => void;
  /** Runs before logging out, for example to save unsaved annotations. Log out waits for it. */
  onBeforeLogout?: () => Promise<unknown> | void;
}

export interface AccountParamWatcherProps {
  /** Called when the URL asks for the change-password dialog (`?account=password`). */
  onChangePassword: () => void;
}
