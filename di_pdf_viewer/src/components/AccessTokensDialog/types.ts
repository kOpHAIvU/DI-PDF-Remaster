import { AccessToken, CreatedAccessToken } from '~/services/types';

export interface AccessTokensDialogProps {
  open: boolean;
  onClose: () => void;
}

/** The dialog's three steps (docs/design/mcp-server-design.md, section 5). */
export type AccessTokensStep = { kind: 'list' } | { kind: 'create' } | { kind: 'shown'; created: CreatedAccessToken };

export interface TokenListStepProps {
  onCreate: () => void;
}

export interface TokenRowProps {
  token: AccessToken;
  now: Date;
  onRevoke: (token: AccessToken) => void;
  onRemove: (token: AccessToken) => void;
  /** The token whose removal is in flight, so its button shows a spinner. */
  busy: boolean;
}

export interface RevokeTokenDialogProps {
  token: AccessToken | null;
  onCancel: () => void;
  onConfirm: (token: AccessToken) => void;
}

export interface CreateTokenStepProps {
  onBack: () => void;
  onCreated: (created: CreatedAccessToken) => void;
}

export interface CreateTokenForm {
  name: string;
  expiresInDays: number;
}

export interface TokenShownStepProps {
  created: CreatedAccessToken;
  onDone: () => void;
}

export interface CopyFieldProps {
  id: string;
  label: string;
  value: string;
  copyLabel: string;
  multiline?: boolean;
  hint?: string;
  autoFocus?: boolean;
}
