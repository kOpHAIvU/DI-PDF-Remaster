import { MAX_SAVED_SIGNATURES, SIGNATURES_STORAGE_KEY } from '~/constants/annotationImages';

/**
 * Saved signatures (spec 11.7): PNG data URLs in this browser's `localStorage`, per user id, newest first. They only
 * reach the server as a placed annotation.
 */
export function loadSignatures(userId: string): string[] {
  try {
    const raw = localStorage.getItem(SIGNATURES_STORAGE_KEY + userId);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function store(userId: string, signatures: string[]) {
  try {
    localStorage.setItem(SIGNATURES_STORAGE_KEY + userId, JSON.stringify(signatures));
  } catch (error) {
    // Full storage or private mode: the signature is still placed, just not kept.
    console.warn('Saving the signature failed:', error);
  }
  return signatures;
}

export const addSignature = (userId: string, dataUrl: string) =>
  store(userId, [dataUrl, ...loadSignatures(userId).filter((item) => item !== dataUrl)].slice(0, MAX_SAVED_SIGNATURES));

export const removeSignature = (userId: string, index: number) =>
  store(
    userId,
    loadSignatures(userId).filter((_, i) => i !== index),
  );
