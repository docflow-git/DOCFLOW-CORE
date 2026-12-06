import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Request, Response } from "express";
import { ZodError } from "zod";
import type { ApiError } from "../utils/api-response";

/** Same envelope as ResponseInterceptor, for failures. Internals are never leaked on 5xx. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger("Exceptions");

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request & { id?: string }>();
    const res = http.getResponse<Response>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let error = "Internal Server Error";
    let message = "Something went wrong";
    let details: unknown;
    let extra: { code?: string; existing?: unknown } = {};

    if (exception instanceof ZodError) {
      statusCode = HttpStatus.BAD_REQUEST;
      error = "Bad Request";
      message = "Validation failed";
      details = exception.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    } else if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === "string") {
        message = body;
      } else {
        const b = body as { message?: string | string[]; error?: string; code?: string; existing?: unknown };
        if (b.code) extra = { code: b.code, ...(b.existing !== undefined && { existing: b.existing }) };
        error = b.error ?? exception.name;
        if (Array.isArray(b.message)) {
          message = "Validation failed";
          details = b.message;
        } else {
          message = b.message ?? exception.message;
        }
      }
    }

    if (statusCode >= 500) {
      this.logger.error(
        `${req.method} ${req.originalUrl} -> ${statusCode} requestId=${req.id}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const payload: ApiError = {
      success: false,
      statusCode,
      error,
      message,
      ...(details !== undefined && { details }),
      ...extra,
      ...(req.id && { requestId: req.id }),
    };
    res.status(statusCode).json(payload);
  }
}
