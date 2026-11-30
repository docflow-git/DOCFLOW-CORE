import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { map, Observable } from "rxjs";
import { SKIP_RESPONSE_TRANSFORM_KEY } from "../decorators/response-message.decorator";

export interface ApiResponse<T> {
  data: T;
  meta: { timestamp: string; path: string };
}


@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T> | T> {
  constructor(private readonly reflector: Reflector) {}

  intercept(ctx: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T> | T> {
    if (ctx.getType() !== "http") return next.handle();
    if (this.reflector.getAllAndOverride<boolean>(SKIP_RESPONSE_TRANSFORM_KEY, [ctx.getHandler(), ctx.getClass()])) {
      return next.handle();
    }

    const req = ctx.switchToHttp().getRequest();

    return next.handle().pipe(
      map((body) => {
        if (body instanceof StreamableFile || Buffer.isBuffer(body)) return body;
        return {
          data: body ?? (null as T),
          meta: { timestamp: new Date().toISOString(), path: req.originalUrl ?? req.url },
        };
      }),
    );
  }
}
