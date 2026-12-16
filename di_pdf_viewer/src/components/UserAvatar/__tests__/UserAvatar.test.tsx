import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { UserAvatar } from '..';

describe('UserAvatar', () => {
  it('shows the initials of the name when there is no photo', () => {
    render(<UserAvatar name="Vu Le" avatar={null} />);
    expect(screen.getByText('VL')).toBeInTheDocument();
  });

  it('shows the initials while a photo is loading', () => {
    render(<UserAvatar name="Vu Le" avatar="https://example.com/vu.webp" />);
    expect(screen.getByText('VL')).toBeInTheDocument();
  });

  it('shows the dsys user icon when there is no name either', () => {
    const { container } = render(<UserAvatar name="" />);
    expect(container.querySelector('[data-slot="avatar-fallback"] svg')).toBeInTheDocument();
  });
});
