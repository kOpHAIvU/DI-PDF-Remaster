export interface NotificationPanelProps {
  /** Closes the dropdown or drawer (after a row or "View all" is chosen). */
  onClose: () => void;
  /** Phone drawer: 44px rows and buttons. */
  touch?: boolean;
}
