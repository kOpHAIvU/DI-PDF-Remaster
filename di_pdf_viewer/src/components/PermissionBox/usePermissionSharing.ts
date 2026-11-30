import { useCallback, useState } from 'react';

import { useTimedFlag } from '~/hooks/useTimedFlag';
import { pdfService } from '~/services/pdfService';
import { ACCESS, PdfData, SharedLink, SharedUser, UserSummary } from '~/services/types';

const TOAST_MS = 1000;

/** State + API calls behind the share dialog: visibility, shared links, per-user access. */
export function usePermissionSharing(pdfData: PdfData, onSaved: () => void) {
  const [isPublic, setIsPublic] = useState(pdfData.isPublic);
  const [links, setLinks] = useState<SharedLink[]>(pdfData.sharedLink ?? []);
  const [sharedUsers, setSharedUsers] = useState<SharedUser[]>(pdfData.sharedWith ?? []);
  // Roles the server has stored, so Save only sends what changed.
  const [savedAccess, setSavedAccess] = useState(
    () => new Map((pdfData.sharedWith ?? []).map(({ userId, access }) => [userId, access])),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);
  const saveSuccess = useTimedFlag(TOAST_MS);
  const saveError = useTimedFlag(TOAST_MS);

  const changeVisibility = useCallback(
    async (nextPublic: boolean) => {
      setIsPublic(nextPublic);
      try {
        const { sharedLink } = await pdfService.setPublic(pdfData._id, nextPublic);
        if (nextPublic) {
          setLinks(sharedLink);
        } else {
          // Going private removes every link and invited user on the server; mirror that here, or the
          // old users reappear when sharing is turned back on although they no longer have access.
          setLinks([]);
          setSharedUsers([]);
          setSavedAccess(new Map());
        }
      } catch (error) {
        console.error('Change visibility error:', error);
        setIsPublic(!nextPublic);
      }
    },
    [pdfData._id],
  );

  const addUser = useCallback((user: UserSummary) => {
    setSharedUsers((prev) =>
      prev.some((shared) => shared.userId === user._id) ? prev : [...prev, { userId: user._id, access: ACCESS.VIEW }],
    );
  }, []);

  const changeAccess = useCallback(
    (userId: string, access: string) => {
      // Removing someone who was only picked, never saved, just takes them off the list: nothing to send.
      if (access === ACCESS.REMOVE && !savedAccess.has(userId)) {
        setSharedUsers((prev) => prev.filter((user) => user.userId !== userId));
        return;
      }
      setSharedUsers((prev) => prev.map((user) => (user.userId === userId ? { ...user, access } : user)));
    },
    [savedAccess],
  );

  const save = useCallback(async () => {
    const changed = sharedUsers.filter(({ userId, access }) => savedAccess.get(userId) !== access);
    if (changed.length === 0) {
      onSaved();
      return;
    }

    setIsSaving(true);
    setSaveProgress(0);
    let done = 0;
    try {
      await Promise.all(
        changed.map(async ({ userId, access }) => {
          await pdfService.addUserPermission(pdfData._id, userId, access);
          done += 1;
          setSaveProgress((done / changed.length) * 100);
        }),
      );
      saveSuccess.show(onSaved);
    } catch (error) {
      console.error('Save permission error:', error);
      saveError.show();
    } finally {
      setIsSaving(false);
    }
  }, [sharedUsers, savedAccess, pdfData._id, onSaved, saveSuccess, saveError]);

  return {
    isPublic,
    links,
    sharedUsers,
    changeVisibility,
    addUser,
    changeAccess,
    save,
    isSaving,
    saveProgress,
    saveSuccess,
    saveError,
  };
}
