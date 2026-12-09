import { useCallback, useState } from 'react';

import { SIGNATURE_WIDTH_PT } from '~/constants/annotationImages';
import type { PdfEngine } from '~/lib/pdf-engine';
import { dataUrlToPlacedImage } from '~/utils/annotationImage';

import { useSignatures } from './useSignatures';
import { PlaceTarget } from '../components/types';

/**
 * Signatures end to end (spec 11.7): the saved list, the dialog, and placing one, with the pointer (armed) or at a
 * point from the page menu ("Add signature here").
 */
export function useSignaturePlacement(engine: PdfEngine | null, userId: string | undefined) {
  const saved = useSignatures(userId);
  const [dialog, setDialog] = useState<{ target: PlaceTarget | null } | null>(null);

  const place = useCallback(
    async (dataUrl: string, target: PlaceTarget | null) => {
      if (!engine) return;
      const image = await dataUrlToPlacedImage(dataUrl, 'Signature', SIGNATURE_WIDTH_PT);
      if (target) await engine.placeImage(target.page, target.point, image);
      else await engine.armImage('signature', image);
    },
    [engine],
  );

  /** From the page menu: the newest saved signature goes straight there; with none saved, the dialog opens first. */
  const addAt = useCallback(
    (target: PlaceTarget) => {
      if (saved.signatures[0]) void place(saved.signatures[0], target);
      else setDialog({ target });
    },
    [saved.signatures, place],
  );

  const handlePlace = (dataUrl: string, keep: boolean) => {
    if (keep) saved.add(dataUrl);
    void place(dataUrl, dialog?.target ?? null);
  };

  return {
    signatures: saved.signatures,
    remove: saved.remove,
    dialogOpen: !!dialog,
    openDialog: () => setDialog({ target: null }),
    closeDialog: () => setDialog(null),
    handlePlace,
    addAt,
  };
}
