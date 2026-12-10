import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

import { ENV } from '~/config/env';
import { useAuthToken } from '~/hooks/useAuthToken';
import { AnnotationsChangedEvent } from '~/services/types';

import { AnnotationSync } from '../annotationSync';
import { SOCKET_EVENTS } from '../constants';

/**
 * Real-time collaboration: joins the file's socket room and applies collaborators' saved changes. Clients only
 * listen; the server sends `annotations:changed` after each saved batch, leaving out the editor who saved (our socket
 * id goes with each save), and `fileTrashed` when the owner moves the file to Trash. The server checks the role on
 * join, the same rules as opening the file.
 */
export function useAnnotationCollab(
  pdfId: string | undefined,
  shared: string | null,
  sync: AnnotationSync | null,
  onTrashed: () => void,
  onHistoryChanged?: () => void,
) {
  const onTrashedRef = useRef(onTrashed);
  onTrashedRef.current = onTrashed;
  const onHistoryChangedRef = useRef(onHistoryChanged);
  onHistoryChangedRef.current = onHistoryChanged;
  // Reconnect when the login changes, so the server re-checks the role with the current token.
  const token = useAuthToken();

  useEffect(() => {
    if (!pdfId || !sync) return undefined;
    const socket = io(ENV.SOCKET_URI, { auth: { token } });
    // Join again after a reconnect: the server forgets rooms when the connection drops.
    const join = () => {
      sync.setSocketId(socket.id ?? null);
      socket.emit(SOCKET_EVENTS.JOIN, { pdfId, shared });
    };
    const handleChanged = (event: AnnotationsChangedEvent) => {
      sync.applyRemote(event).catch((error: unknown) => console.warn('Applying a collaborator change failed:', error));
    };
    socket.on('connect', join);
    socket.on(SOCKET_EVENTS.CHANGED, handleChanged);
    socket.on(SOCKET_EVENTS.HISTORY_CHANGED, (event: { pdfId?: string }) => {
      if (event?.pdfId === pdfId) onHistoryChangedRef.current?.();
    });
    socket.on(SOCKET_EVENTS.TRASHED, (event: { pdfId?: string }) => {
      if (event?.pdfId === pdfId) onTrashedRef.current();
    });
    socket.on(SOCKET_EVENTS.EXCEPTION, (error: { message?: string }) => {
      console.warn('Live collaboration refused:', error?.message ?? error);
    });
    return () => {
      sync.setSocketId(null);
      socket.disconnect();
    };
  }, [pdfId, shared, token, sync]);
}
