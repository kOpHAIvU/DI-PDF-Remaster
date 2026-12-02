/** Stars shown in place of the hidden part of an address; fixed, so the mask doesn't reveal the name's length. */
const MASK = '*****';

/**
 * Hide most of an address for display: the first letter and the domain stay (`hoangle293vu@gmail.com` →
 * `h*****@gmail.com`). Anything without an `@` is returned unchanged.
 */
export const maskEmail = (email: string): string => {
  const at = email.lastIndexOf('@');
  if (at < 1) return email;
  return `${email[0]}${MASK}${email.slice(at)}`;
};
