import { Core } from '@pdftron/webviewer';
import { MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

import { ENV } from '~/config/env';
import { useAuthToken } from '~/hooks/useAuthToken';

const EVENTS = {
  JOIN: 'joinPdfRoom',
  SEND: 'msgToServer',
  RECEIVE: 'msgToClient',
  /** Emitted by NestJS when a handler throws `WsException`. */
  EXCEPTION: 'exception',
} as const;

/** Replaces all annotations with `xfdf` without echoing the change back to the server. */
export async function replaceAnnotations(
  annotationManager: Core.AnnotationManager,
  xfdf: string,
  isImportingRef: MutableRefObject<boolean>,
) {
  isImportingRef.current = true;
  try {
    annotationManager.deleteAnnotations(annotationManager.getAnnotationsList(), { force: true });
    await annotationManager.importAnnotations(xfdf);
  } finally {
    isImportingRef.current = false;
  }
}

/**
 * Real-time collaboration: joins the PDF's socket room, applies annotations pushed by other
 * clients and returns `broadcast` to push local changes.
 * The server checks the role on join (JWT from the handshake, plus the share token) and only
 * relays changes from Owner/Edit, the same rules as opening the file.
 */
export function useAnnotationCollab(
  pdfId: string | undefined,
  shared: string | null,
  annotationManager: Core.AnnotationManager | null,
  isImportingRef: MutableRefObject<boolean>,
) {
  // Reconnect when the login changes, so the server re-checks the role with the current token.
  const token = useAuthToken();
  const socketRef = useRef<Socket | null>(null);
  // Also kept in state so the message listener below re-attaches to a new socket.
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!pdfId) return undefined;
    const next = io(ENV.SOCKET_URI, { auth: { token } });
    next.emit(EVENTS.JOIN, { pdfId, shared });
    // The server refuses a join or an edit it doesn't allow (no access, read-only role, revoked access).
    next.on(EVENTS.EXCEPTION, (error: { message?: string }) => {
      console.warn('Live collaboration refused:', error?.message ?? error);
    });
    socketRef.current = next;
    setSocket(next);
    return () => {
      next.disconnect();
      socketRef.current = null;
      setSocket(null);
    };
  }, [pdfId, shared, token]);

  // One listener per (socket, manager); the old code added a new one on every re-render and never removed them.
  useEffect(() => {
    if (!socket || !annotationManager) return undefined;

    const handleMessage = (data: { message?: string }) => {
      if (data.message) void replaceAnnotations(annotationManager, data.message, isImportingRef);
    };
    socket.on(EVENTS.RECEIVE, handleMessage);
    return () => {
      socket.off(EVENTS.RECEIVE, handleMessage);
    };
  }, [socket, annotationManager, isImportingRef]);

  return useCallback((xfdf: string) => socketRef.current?.emit(EVENTS.SEND, { pdfId, message: xfdf }), [pdfId]);
}
