import { Controller, Logger } from '@nestjs/common';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';

import { OcrResults } from './ocr-results.service';
import { OCR_RESULT_PATTERN } from './ocr.constants';
import { RETRY_DELAY_MS } from '../search/search.consumer.constants';

/**
 * Reads the durable `ocr_results` queue (manual acks, one message at a time). A malformed or stale result is
 * acknowledged and dropped; when MongoDB or RabbitMQ fails, the message goes back on the queue after a pause.
 */
@Controller()
export class OcrResultsConsumer {
  private readonly logger = new Logger(OcrResultsConsumer.name);

  constructor(private readonly results: OcrResults) {}

  @EventPattern(OCR_RESULT_PATTERN)
  async handle(@Payload() payload: unknown, @Ctx() context: RmqContext) {
    const channel = context.getChannelRef() as {
      ack: (msg: unknown) => void;
      nack: (msg: unknown, allUpTo: boolean, requeue: boolean) => void;
    };
    const raw = context.getMessage();
    try {
      await this.results.handle(payload);
      channel.ack(raw);
    } catch (error) {
      this.logger.warn(`Storing an OCR result failed, retrying: ${String(error)}`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      channel.nack(raw, false, true);
    }
  }
}
