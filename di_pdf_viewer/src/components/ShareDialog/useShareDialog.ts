import { toast } from '@vulh/dsys';
import { useCallback, useRef, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { getErrorMessage } from '~/services/apiClient';
import { pdfService } from '~/services/pdfService';
import { ACCESS, PdfData, SharedUser, UserSummary } from '~/services/types';
import { orFallback } from '~/utils/user';

import { SHARE_TOAST_MS, UNDO_TOAST_MS } from './constants';
import { InviteRole } from './types';

/**
 * State and server calls behind the share dialog (spec 6.6). Every change saves at once: invites and role changes
 * are sent straight away, general access too, and a removal is sent when its Undo toast closes, so Undo needs no
 * second request (and sends no second invitation email).
 */
export function useShareDialog(file: PdfData, onChanged: () => void) {
  const { t } = useTranslation();
  const [isPublic, setIsPublic] = useState(file.isPublic);
  const [links, setLinks] = useState(file.sharedLink ?? []);
  const [people, setPeople] = useState<SharedUser[]>(file.sharedWith ?? []);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const onChangedRef = useRef(onChanged);
  onChangedRef.current = onChanged;
  // The server's message (file-roles B, C) when it sent one.
  const errorText = useCallback((error: unknown) => getErrorMessage(error) ?? t('popup.permissionUpdateFailed'), [t]);

  const setPersonPending = (userId: string, isPending: boolean) =>
    setPending((current) => {
      const next = new Set(current);
      if (isPending) next.add(userId);
      else next.delete(userId);
      return next;
    });

  const turnOnSharing = useCallback(async () => {
    setIsPublic(true);
    try {
      const { sharedLink } = await pdfService.setPublic(file._id, true);
      setLinks(sharedLink);
      onChangedRef.current();
    } catch (error) {
      setIsPublic(false);
      toast.error(errorText(error));
    }
  }, [file._id, errorText]);

  /** The server drops every invited person and both links (file-roles B4); mirror that here. */
  const restrict = useCallback(async () => {
    try {
      await pdfService.setPublic(file._id, false);
      setIsPublic(false);
      setLinks([]);
      setPeople([]);
      toast(t('sharing.toast.restricted'), {
        description: t('sharing.toast.restrictedDescription'),
        duration: SHARE_TOAST_MS,
      });
      onChangedRef.current();
    } catch (error) {
      toast.error(errorText(error));
    }
  }, [file._id, t, errorText]);

  /** One request per person (file-roles C10). Returns the people the server refused, with its message shown. */
  const invite = useCallback(
    async (users: UserSummary[], role: InviteRole) => {
      const results = await Promise.allSettled(
        users.map((user) => pdfService.addUserPermission(file._id, user._id, role)),
      );
      const invited = users.filter((_, index) => results[index].status === 'fulfilled');
      const failed = users.filter((_, index) => results[index].status === 'rejected');

      if (invited.length > 0) {
        setPeople((current) => [
          ...current.filter((person) => !invited.some((user) => user._id === person.userId)),
          ...invited.map((user) => ({ userId: user._id, access: role })),
        ]);
        const title =
          invited.length === 1
            ? t('sharing.toast.invited', { name: orFallback(invited[0].fullName, invited[0].gmail) })
            : t('sharing.toast.invitedMany', { count: invited.length });
        toast.success(title, { description: t('sharing.toast.invitedDescription'), duration: SHARE_TOAST_MS });
        onChangedRef.current();
      }
      results.forEach((result) => {
        if (result.status === 'rejected') toast.error(errorText(result.reason));
      });
      return failed;
    },
    [file._id, t, errorText],
  );

  const changeRole = useCallback(
    async (userId: string, role: InviteRole, name: string) => {
      const previous = people.find((person) => person.userId === userId)?.access;
      if (!previous || previous === role) return;
      setPeople((current) =>
        current.map((person) => (person.userId === userId ? { ...person, access: role } : person)),
      );
      setPersonPending(userId, true);
      try {
        await pdfService.addUserPermission(file._id, userId, role);
        onChangedRef.current();
      } catch {
        setPeople((current) =>
          current.map((person) => (person.userId === userId ? { ...person, access: previous } : person)),
        );
        toast.error(t('sharing.toast.changeFailed', { name }));
      } finally {
        setPersonPending(userId, false);
      }
    },
    [people, file._id, t],
  );

  /**
   * Takes the row away at once and offers Undo for 5 s. The request goes out when the toast closes without Undo.
   * `onRestored` lets the list move focus back to the restored row.
   */
  const remove = useCallback(
    (userId: string, name: string, onRestored?: () => void) => {
      const index = people.findIndex((person) => person.userId === userId);
      if (index < 0) return;
      const removed = people[index];
      setPeople((current) => current.filter((person) => person.userId !== userId));

      let settled = false;
      const commit = async () => {
        if (settled) return;
        settled = true;
        try {
          await pdfService.addUserPermission(file._id, userId, ACCESS.REMOVE);
          onChangedRef.current();
        } catch {
          setPeople((current) => {
            const next = [...current];
            next.splice(Math.min(index, next.length), 0, removed);
            return next;
          });
          toast.error(t('sharing.toast.changeFailed', { name }));
        }
      };
      const undo = () => {
        if (settled) return;
        settled = true;
        setPeople((current) => {
          const next = [...current];
          next.splice(Math.min(index, next.length), 0, removed);
          return next;
        });
        onRestored?.();
      };

      toast(t('sharing.toast.removed', { name }), {
        duration: UNDO_TOAST_MS,
        action: { label: t('common.undo'), onClick: undo },
        onAutoClose: () => void commit(),
        onDismiss: () => void commit(),
      });
    },
    [people, file._id, t],
  );

  return { isPublic, links, people, pending, turnOnSharing, restrict, invite, changeRole, remove };
}
