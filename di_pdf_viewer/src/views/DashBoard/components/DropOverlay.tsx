import { Heading } from '@vulh/dsys';

import { DropOverlayProps } from './types';

export function DropOverlay({ label }: DropOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-9999 flex items-center justify-center bg-background/80 backdrop-blur-xs">
      <Heading level={2} size="xl" className="px-6 text-center text-primary">
        {label}
      </Heading>
    </div>
  );
}
