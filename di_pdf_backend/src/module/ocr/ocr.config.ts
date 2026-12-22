import { ConfigService } from '@nestjs/config';

/** `OCR_ENABLED=true` queues uploads for the OCR worker and reads its results. Off by default. */
export const isOcrEnabled = (config: Pick<ConfigService, 'get'>) =>
  String(config.get<string>('OCR_ENABLED') ?? '').toLowerCase() === 'true';
