import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@vulh/dsys';
import { useRef, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { MCP_SETUP_GUIDE_URL } from './constants';
import { CreateTokenStep } from './CreateTokenStep';
import { TokenListStep } from './TokenListStep';
import { TokenShownStep } from './TokenShownStep';
import { AccessTokensDialogProps, AccessTokensStep } from './types';

/**
 * Account menu → Settings → Access tokens (docs/design/mcp-server-design.md, section 5): one dialog with three steps,
 * list → create → shown once. While the new token is shown only **Done** closes it, so it isn't lost by accident.
 */
export function AccessTokensDialog({ open, onClose }: AccessTokensDialogProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<AccessTokensStep>({ kind: 'list' });
  const contentRef = useRef<HTMLDivElement>(null);
  const locked = step.kind === 'shown';

  // The secret lives only in this state: going back to the list, or closing, drops it.
  const close = () => {
    setStep({ kind: 'list' });
    onClose();
  };
  const keepOpenWhileShown = (event: Event) => {
    if (locked) event.preventDefault();
  };

  const titleKey = { list: 'accessTokens.title', create: 'accessTokens.createTitle', shown: 'accessTokens.shownTitle' };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !locked && close()}>
      <DialogContent
        ref={contentRef}
        tabIndex={-1}
        closeLabel={t('common.close')}
        showCloseButton={!locked}
        className="flex max-h-[min(90dvh,720px)] flex-col outline-none"
        // Focus the dialog itself, never the first Revoke button.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          contentRef.current?.focus();
        }}
        onEscapeKeyDown={keepOpenWhileShown}
        onInteractOutside={keepOpenWhileShown}
      >
        <DialogHeader>
          <DialogTitle>{t(titleKey[step.kind])}</DialogTitle>
          <DialogDescription>
            {t('accessTokens.description')}{' '}
            <a href={MCP_SETUP_GUIDE_URL} target="_blank" rel="noreferrer" className="text-primary underline">
              {t('accessTokens.setupGuide')}
            </a>
          </DialogDescription>
        </DialogHeader>

        {/* Mounted only while open: the list reloads and the form starts empty every time. */}
        {open && step.kind === 'list' && <TokenListStep onCreate={() => setStep({ kind: 'create' })} />}
        {open && step.kind === 'create' && (
          <CreateTokenStep
            onBack={() => setStep({ kind: 'list' })}
            onCreated={(created) => setStep({ kind: 'shown', created })}
          />
        )}
        {open && step.kind === 'shown' && (
          <TokenShownStep created={step.created} onDone={() => setStep({ kind: 'list' })} />
        )}
      </DialogContent>
    </Dialog>
  );
}
