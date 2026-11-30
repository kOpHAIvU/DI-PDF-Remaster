import { Logger } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

const saltRounds = 10;
const logger = new Logger('PasswordHelper');

export const hashPasswordHelper = async (plainPassword: string) => {
  try {
    return await bcrypt.hash(plainPassword, saltRounds);
  } catch (error) {
    logger.error('Failed to hash password', error instanceof Error ? error.stack : undefined);
  }
};

export const comparePasswordHelper = async (plainPassword: string, hashPassword: string) => {
  try {
    return await bcrypt.compare(plainPassword, hashPassword);
  } catch (error) {
    logger.error('Failed to compare password', error instanceof Error ? error.stack : undefined);
  }
};
