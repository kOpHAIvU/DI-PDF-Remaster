import { faChevronDown, faCircleInfo, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Icon,
  Spinner,
  Text,
} from '@vulh/dsys';
import { useRef } from 'react';

import { UserAvatar } from '~/components/UserAvatar';
import { useAuth } from '~/contexts/AuthContext';
import { useTranslation } from '~/hooks/useTranslation';
import { useUserInfo } from '~/hooks/useUserInfo';
import { orFallback } from '~/utils/user';

import { AVATAR_STACK_SIZE, ROLE_OPTIONS } from './constants';
import { InviteRole, PeopleListProps, PersonRowProps, RolePillProps } from './types';

function PersonRow({ userId, trailing }: PersonRowProps) {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const user = useUserInfo(userId);

  return (
    <li className="-mx-2 flex h-[52px] items-center gap-3 rounded-lg px-2 hover:bg-accent">
      <UserAvatar
        name={user?.fullName || user?.gmail}
        avatar={user?.avatar}
        className="size-8"
        fallbackClassName="text-xs"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Text weight="semibold" className="truncate">
          {orFallback(user?.fullName, t('common.noName'))}
          {userId === profile?._id && <span className="font-normal text-muted-foreground"> {t('sharing.you')}</span>}
        </Text>
        <Text variant="muted" size="xs" className="truncate">
          {user?.gmail ?? ''}
        </Text>
      </div>
      {trailing}
    </li>
  );
}

function RolePill({ person, name, isPending, onRoleChange, onRemove }: RolePillProps) {
  const { t } = useTranslation();
  const current = ROLE_OPTIONS.find((option) => option.value === person.access) ?? ROLE_OPTIONS[1];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          data-role-pill={person.userId}
          className="h-[30px] shrink-0 gap-1.5 rounded-full px-2.5 text-[13px] font-medium"
          aria-label={t('sharing.accessFor', { name })}
          disabled={isPending}
        >
          {isPending && <Spinner label="" className="size-3" />}
          {t(current.labelKey)}
          <Icon icon={faChevronDown} className="size-2.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[220px]">
        <DropdownMenuRadioGroup value={current.value} onValueChange={(value) => onRoleChange(value as InviteRole)}>
          {ROLE_OPTIONS.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="items-start">
              <span className="flex flex-col">
                <span>{t(option.labelKey)}</span>
                <span className="text-xs text-muted-foreground">{t(option.descriptionKey)}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onRemove}>
          <Icon icon={faTrashCan} />
          {t('sharing.role.remove')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The role pill needs the person's name for its label and toasts; resolve it once per row. */
function InvitedRow({
  person,
  isPending,
  onRoleChange,
  onRemove,
}: {
  person: PeopleListProps['people'][number];
  isPending: boolean;
  onRoleChange: (userId: string, role: InviteRole, name: string) => void;
  onRemove: (userId: string, name: string) => void;
}) {
  const { t } = useTranslation();
  const user = useUserInfo(person.userId);
  const name = orFallback(user?.fullName, user?.gmail ?? t('common.noName'));

  return (
    <PersonRow
      userId={person.userId}
      trailing={
        <RolePill
          person={person}
          name={name}
          isPending={isPending}
          onRoleChange={(role) => onRoleChange(person.userId, role, name)}
          onRemove={() => onRemove(person.userId, name)}
        />
      }
    />
  );
}

function AvatarStack({ userIds }: { userIds: string[] }) {
  return (
    <span className="flex">
      {userIds.slice(0, AVATAR_STACK_SIZE).map((userId) => (
        <StackAvatar key={userId} userId={userId} />
      ))}
    </span>
  );
}

function StackAvatar({ userId }: { userId: string }) {
  const user = useUserInfo(userId);
  return (
    <UserAvatar
      name={user?.fullName || user?.gmail}
      avatar={user?.avatar}
      className="-ml-1.5 size-6 ring-2 ring-background first:ml-0"
      fallbackClassName="text-[10px]"
    />
  );
}

/** Owner and invited people in one plain list (spec 6.6, item 3). */
export function PeopleList({ ownerId, isPublic, people, pending, onRoleChange, onRemove }: PeopleListProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLUListElement>(null);
  const total = people.length + 1;

  // After a removal, focus the next row's pill (or the previous one at the end of the list).
  const focusPillAfter = (userId: string) => {
    const index = people.findIndex((person) => person.userId === userId);
    const next = people[index + 1] ?? people[index - 1];
    requestAnimationFrame(() => {
      if (next) listRef.current?.querySelector<HTMLElement>(`[data-role-pill="${next.userId}"]`)?.focus();
    });
  };

  return (
    <section className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <Text weight="semibold">{t('sharing.people')}</Text>
        {isPublic && (
          <span className="flex items-center gap-2">
            <AvatarStack userIds={[ownerId, ...people.map((person) => person.userId)]} />
            <Text variant="muted" size="xs">
              {t('sharing.peopleCount', { count: total })}
            </Text>
          </span>
        )}
      </div>

      <ul ref={listRef} className="flex flex-col overflow-y-auto px-2 sm:max-h-[264px]">
        <PersonRow
          userId={ownerId}
          trailing={
            <span className="shrink-0 text-[13px] font-medium text-muted-foreground">{t('sharing.owner')}</span>
          }
        />
        {isPublic &&
          people.map((person) => (
            <InvitedRow
              key={person.userId}
              person={person}
              isPending={pending.has(person.userId)}
              onRoleChange={onRoleChange}
              onRemove={(userId, name) => {
                focusPillAfter(userId);
                onRemove(userId, name);
              }}
            />
          ))}
      </ul>

      {!isPublic && (
        <p className="flex items-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-[13px] text-muted-foreground">
          <Icon icon={faCircleInfo} className="size-3.5 shrink-0" />
          {t('sharing.restrictedHint')}
        </p>
      )}
    </section>
  );
}
