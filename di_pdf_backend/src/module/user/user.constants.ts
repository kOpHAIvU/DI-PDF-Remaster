/** Fields never sent to the browser: the password hash and the activation / reset state. */
export const PRIVATE_USER_FIELDS =
  '-password -codeId -codeExpired -lastEmailSentAt -resetTokenHash -resetTokenExpired -lastResetEmailAt -knownDevices';
