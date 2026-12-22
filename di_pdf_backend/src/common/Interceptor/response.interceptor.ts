import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { map, Observable } from 'rxjs';

import type { Response } from 'express';

/** Wraps JSON answers as `{ statusCode, message, data }`. Raw bytes (`StreamableFile`) are sent as they are. */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((data: unknown) =>
        data instanceof StreamableFile
          ? data
          : {
              statusCode: context.switchToHttp().getResponse<Response>().statusCode,
              message: 'Success',
              data,
            },
      ),
    );
  }
}
