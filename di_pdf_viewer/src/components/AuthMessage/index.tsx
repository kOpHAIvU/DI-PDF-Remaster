import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, Heading, Icon } from '@vulh/dsys';
import Link from 'next/link';

import { ROUTES } from '~/constants/routes';
import { useTranslation } from '~/hooks/useTranslation';

import { AuthMessageProps } from './types';

/**
 * Centred icon, title and description with actions under it: the "check your email" page after sign-up and the
 * activation-link problems (screen 11 in the login-flow wireframe).
 */
export function AuthMessage({ icon, title, description, children }: AuthMessageProps) {
  return (
    <Empty className="mx-auto max-w-xl">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon={icon} />
        </EmptyMedia>
        <Heading level={1} className="text-lg font-medium tracking-normal">
          {title}
        </Heading>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>{children}</EmptyContent>
    </Empty>
  );
}

export function BackToSignIn() {
  const { t } = useTranslation();

  return (
    <Button variant="link" size="sm" asChild>
      <Link href={ROUTES.AUTH.SIGN_IN}>{t('activate.backToSignIn')}</Link>
    </Button>
  );
}
