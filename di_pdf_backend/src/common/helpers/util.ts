import { Logger } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';

const saltRounds = 10;
const logger = new Logger('PasswordHelper');

export const hashPasswordHelper = async (plainPassword: string) => {
  try {
    return await bcrypt.hash(plainPassword, saltRounds);
  } catch (error) {
    logger.error('Failed to hash password', error instanceof Error ? error.stack : undefined);
  }
};

/** SHA-256 hex of a one-time token, so the database never holds a usable token. */
export const hashTokenHelper = (token: string) => createHash('sha256').update(token).digest('hex');

export const comparePasswordHelper = async (plainPassword: string, hashPassword: string) => {
  try {
    return await bcrypt.compare(plainPassword, hashPassword);
  } catch (error) {
    logger.error('Failed to compare password', error instanceof Error ? error.stack : undefined);
  }
};
