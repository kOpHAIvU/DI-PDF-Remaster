import { Core } from '@pdftron/webviewer';
import { MutableRefObject, useCallback, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

import { ENV } from '~/config/env';

const EVENTS = {
  JOIN: 'joinPdfRoom',
  SEND: 'msgToServer',
  RECEIVE: 'msgToClient',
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
 */
export function useAnnotationCollab(
  pdfId: string | undefined,
  annotationManager: Core.AnnotationManager | null,
  isImportingRef: MutableRefObject<boolean>,
) {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!pdfId) return undefined;
    const socket = io(ENV.SOCKET_URI);
    socket.emit(EVENTS.JOIN, pdfId);
    socketRef.current = socket;
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [pdfId]);

  // One listener per (socket, manager); the old code added a new one on every re-render and never removed them.
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !annotationManager) return undefined;

    const handleMessage = (data: { message?: string }) => {
      if (data.message) void replaceAnnotations(annotationManager, data.message, isImportingRef);
    };
    socket.on(EVENTS.RECEIVE, handleMessage);
    return () => {
      socket.off(EVENTS.RECEIVE, handleMessage);
    };
  }, [annotationManager, isImportingRef, pdfId]);

  return useCallback((xfdf: string) => socketRef.current?.emit(EVENTS.SEND, { pdfId, message: xfdf }), [pdfId]);
}
