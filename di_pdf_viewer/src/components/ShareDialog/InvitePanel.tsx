import { faEnvelope } from '@fortawesome/free-solid-svg-icons';
import { Button, Icon, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Text } from '@vulh/dsys';
import { useRef, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { ACCESS, UserSummary } from '~/services/types';

import { ROLE_OPTIONS } from './constants';
import { PeopleSearch } from './PeopleSearch';
import { InvitePanelProps, InviteRole } from './types';

/** Invite people with a role (spec 6.6, item 2). Only shown while the file is shared with "Anyone with the link". */
export function InvitePanel({ fileId, ownerId, people, onInvite }: InvitePanelProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [chips, setChips] = useState<UserSummary[]>([]);
  const [role, setRole] = useState<InviteRole>(ACCESS.VIEW);
  const [isInviting, setIsInviting] = useState(false);

  const invite = async () => {
    setIsInviting(true);
    try {
      // Refused people stay as chips so the owner can fix or remove them.
      setChips(await onInvite(chips, role));
    } finally {
      setIsInviting(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-muted p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <PeopleSearch
          fileId={fileId}
          ownerId={ownerId}
          people={people}
          chips={chips}
          inputRef={inputRef}
          onAdd={(user) => setChips((current) => [...current, user])}
          onRemoveChip={(userId) => setChips((current) => current.filter((chip) => chip._id !== userId))}
        />
        <div className="flex shrink-0 gap-2">
          <Select value={role} onValueChange={(value) => setRole(value as InviteRole)}>
            <SelectTrigger
              className="h-10! w-[112px] flex-1 bg-background sm:flex-none"
              aria-label={t('sharing.roleLabel')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROLE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button className="h-10" disabled={chips.length === 0} loading={isInviting} onClick={() => void invite()}>
            {t('sharing.invite')}
          </Button>
        </div>
      </div>
      <Text variant="muted" size="xs" className="flex items-center gap-1.5">
        <Icon icon={faEnvelope} className="size-3" />
        {t('sharing.inviteHint')}
      </Text>
    </div>
  );
}
