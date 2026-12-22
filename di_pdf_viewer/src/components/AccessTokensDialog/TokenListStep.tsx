import { faKey, faPlus } from '@fortawesome/free-solid-svg-icons';
import {
  Alert,
  AlertDescription,
  Button,
  DialogFooter,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Icon,
  Skeleton,
  Text,
  toast,
} from '@vulh/dsys';
import { useCallback, useEffect, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { accessTokenService } from '~/services/accessTokenService';
import { AccessToken, AccessTokenList } from '~/services/types';
import { countActiveTokens, isTokenExpired } from '~/utils/accessTokens';

import { SKELETON_ROWS } from './constants';
import { RevokeTokenDialog } from './RevokeTokenDialog';
import { TokenRow } from './TokenRow';
import { TokenListStepProps } from './types';

/** Step 1: the caller's tokens, with Revoke / Remove, and Create token below a list that scrolls on its own. */
export function TokenListStep({ onCreate }: TokenListStepProps) {
  const { t } = useTranslation();
  const [list, setList] = useState<AccessTokenList | null>(null);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState<AccessToken | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setList(await accessTokenService.list());
    } catch (error) {
      console.error('Load access tokens error:', error);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const deleteToken = async (token: AccessToken, failedKey: string, successKey?: string) => {
    setBusyId(token.id);
    try {
      await accessTokenService.revoke(token.id);
      setList((prev) => prev && { ...prev, items: prev.items.filter((item) => item.id !== token.id) });
      if (successKey) toast.success(t(successKey));
    } catch (error) {
      console.error('Revoke access token error:', error);
      toast.error(t(failedKey));
    } finally {
      setBusyId(null);
    }
  };

  const confirmRevoke = (token: AccessToken) => {
    setConfirming(null);
    void deleteToken(token, 'accessTokens.revokeFailed', 'accessTokens.revoked');
  };

  if (failed) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-col items-start gap-2">
          {t('accessTokens.loadFailed')}
          <Button size="sm" variant="outline" onClick={() => void load()}>
            {t('accessTokens.tryAgain')}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (!list) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <Skeleton key={index} className="h-[68px] w-full rounded-lg" />
        ))}
      </div>
    );
  }

  const now = new Date();
  const active = countActiveTokens(list.items, now);
  const atLimit = active >= list.limit;

  if (list.items.length === 0) {
    return (
      <Empty className="border py-8">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon icon={faKey} />
          </EmptyMedia>
          <EmptyTitle>{t('accessTokens.emptyTitle')}</EmptyTitle>
          <EmptyDescription>{t('accessTokens.emptyDescription')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={onCreate}>
            <Icon icon={faPlus} />
            {t('accessTokens.create')}
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <>
      <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1">
        {list.items.map((token) => (
          <TokenRow
            key={token.id}
            token={token}
            now={now}
            busy={busyId === token.id}
            onRevoke={setConfirming}
            onRemove={(expired) => void deleteToken(expired, 'accessTokens.removeFailed')}
          />
        ))}
      </ul>

      {atLimit && (
        <Alert variant="warning">
          <AlertDescription>{t('accessTokens.limitReached', { limit: list.limit })}</AlertDescription>
        </Alert>
      )}

      <DialogFooter className="items-center sm:justify-between">
        <Text variant="muted" size="sm" role="status">
          {t('accessTokens.activeCount', { count: active, limit: list.limit })}
        </Text>
        <Button onClick={onCreate} disabled={atLimit}>
          <Icon icon={faPlus} />
          {t('accessTokens.create')}
        </Button>
      </DialogFooter>

      <RevokeTokenDialog
        token={confirming && !isTokenExpired(confirming, now) ? confirming : null}
        onCancel={() => setConfirming(null)}
        onConfirm={confirmRevoke}
      />
    </>
  );
}
