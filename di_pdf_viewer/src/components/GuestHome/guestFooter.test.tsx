import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useAppNavigate } from '~/hooks/useAppNavigate';
import { changeLanguage } from '~/localization';

import { GuestFooter } from './GuestFooter';

vi.mock('next/image', () => ({ default: () => null }));
vi.mock('~/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key),
    i18n: { language: 'en' },
  }),
}));
vi.mock('~/hooks/useAppNavigate', () => {
  const navigate = { goSignUp: vi.fn(), goSignIn: vi.fn() };
  return { useAppNavigate: () => navigate };
});
vi.mock('~/localization', () => ({ changeLanguage: vi.fn() }));

describe('GuestFooter', () => {
  it('links to the page sections', () => {
    render(<GuestFooter />);
    expect(screen.getByRole('link', { name: 'guestHome.footer.links.search' })).toHaveAttribute(
      'href',
      '#guest-search-title',
    );
    expect(screen.getByRole('link', { name: 'guestHome.footer.links.sharedLink' })).toHaveAttribute(
      'href',
      '#guest-shared-link',
    );
  });

  it('opens the author links in a new tab', () => {
    render(<GuestFooter />);
    const portfolio = screen.getByRole('link', { name: /guestHome\.footer\.links\.portfolio/ });
    expect(portfolio).toHaveAttribute('href', 'https://lehoangvu.netlify.app/');
    expect(portfolio).toHaveAttribute('target', '_blank');
    expect(portfolio).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('link', { name: /guestHome\.footer\.links\.github/ })).toHaveAttribute(
      'href',
      'https://github.com/kOpHAIvU',
    );
  });

  it('starts sign-up from the Account column', () => {
    render(<GuestFooter />);
    fireEvent.click(screen.getByRole('button', { name: 'guestHome.footer.links.createAccount' }));
    expect(useAppNavigate().goSignUp).toHaveBeenCalled();
  });

  it('switches language, marking the current one', () => {
    render(<GuestFooter />);
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Tiếng Việt' }));
    expect(changeLanguage).toHaveBeenCalledWith('vi');
  });
});
