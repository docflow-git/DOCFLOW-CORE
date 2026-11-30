import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from "@nestjs/common";
import { Observable, tap } from "rxjs";


@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger("HTTP");

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== "http") return next.handle();

    const http = ctx.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();
    const started = Date.now();

    const line = (status: number) => {
      const user = req.user?.id ? ` user=${req.user.id}` : "";
      return `${req.method} ${req.originalUrl ?? req.url} ${status} ${Date.now() - started}ms${user} requestId=${req.id}`;
    };

    return next.handle().pipe(
      tap({
        next: () => this.logger.log(line(res.statusCode)),
        error: (err) => {
          const status = typeof err?.getStatus === "function" ? err.getStatus() : 500;
          const text = line(status);
          if (status >= 500) this.logger.error(text, err?.stack);
          else this.logger.warn(text);
        },
      }),
    );
  }
}
