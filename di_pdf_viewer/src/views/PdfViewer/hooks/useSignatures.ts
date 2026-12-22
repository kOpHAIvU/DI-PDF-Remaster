import { useCallback, useEffect, useState } from 'react';

import { addSignature, loadSignatures, removeSignature } from '~/utils/savedSignatures';

/** The signed-in user's saved signatures in this browser. */
export function useSignatures(userId: string | undefined) {
  const [signatures, setSignatures] = useState<string[]>([]);

  useEffect(() => setSignatures(userId ? loadSignatures(userId) : []), [userId]);

  const add = useCallback((dataUrl: string) => userId && setSignatures(addSignature(userId, dataUrl)), [userId]);
  const remove = useCallback((index: number) => userId && setSignatures(removeSignature(userId, index)), [userId]);

  return { signatures, add, remove };
}
