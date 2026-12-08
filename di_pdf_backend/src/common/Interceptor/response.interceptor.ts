import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { map, Observable } from 'rxjs';

/** Wraps JSON answers as `{ statusCode, message, data }`. Raw bytes (`StreamableFile`) are sent as they are. */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      map((data) =>
        data instanceof StreamableFile
          ? data
          : {
              statusCode: context.switchToHttp().getResponse().statusCode,
              message: 'Success',
              data: data,
            },
      ),
    );
  }
}
