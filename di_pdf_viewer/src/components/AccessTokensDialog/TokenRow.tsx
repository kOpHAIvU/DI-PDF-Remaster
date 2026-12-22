import { Badge, Button, Text } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';
import { isTokenExpired, tokenDaysLeft } from '~/utils/accessTokens';
import { formatDateTime, formatRelative } from '~/utils/date';

import { EXPIRING_SOON_DAYS } from './constants';
import { TokenRowProps } from './types';

/** One token: name, last 4 characters, dates, an expiry badge, and Revoke (active) or Remove (expired). */
export function TokenRow({ token, now, busy, onRevoke, onRemove }: TokenRowProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const expired = isTokenExpired(token, now);
  const daysLeft = tokenDaysLeft(token, now);
  const date = (value: string) => formatRelative(value, lang, now);

  return (
    <li className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Text weight="medium" className="truncate">
            {token.name}
          </Text>
          <Text variant="muted" size="xs" className="font-mono">
            {t('accessTokens.lastFour', { lastFour: token.lastFour })}
          </Text>
          {expired && <Badge variant="destructive">{t('accessTokens.expired')}</Badge>}
          {!expired && daysLeft <= EXPIRING_SOON_DAYS && (
            <Badge variant="warning">{t('accessTokens.expiresInDays', { count: daysLeft })}</Badge>
          )}
        </div>
        <Text variant="muted" size="xs" className="flex flex-wrap gap-x-3 gap-y-0.5">
          <span title={formatDateTime(token.createdAt, lang)}>
            {t('accessTokens.created', { date: date(token.createdAt) })}
          </span>
          <span title={token.lastUsedAt ? formatDateTime(token.lastUsedAt, lang) : undefined}>
            {token.lastUsedAt
              ? t('accessTokens.lastUsed', { date: date(token.lastUsedAt) })
              : t('accessTokens.neverUsed')}
          </span>
          {!expired && (
            <span title={formatDateTime(token.expiresAt, lang)}>
              {t('accessTokens.expires', { date: formatDateTime(token.expiresAt, lang) })}
            </span>
          )}
        </Text>
      </div>
      {expired ? (
        <Button
          size="sm"
          variant="ghost"
          loading={busy}
          aria-label={t('accessTokens.removeLabel', { name: token.name })}
          onClick={() => onRemove(token)}
        >
          {t('accessTokens.remove')}
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          className="text-destructive"
          loading={busy}
          aria-label={t('accessTokens.revokeLabel', { name: token.name })}
          onClick={() => onRevoke(token)}
        >
          {t('accessTokens.revoke')}
        </Button>
      )}
    </li>
  );
}
