import { BadRequestException, createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";

export interface PaginationQuery {
  page: number;
  limit: number;
  offset: number;
}

export interface PaginationOptions {
  defaultLimit?: number;
  maxLimit?: number;
}


export const Pagination = createParamDecorator(
  (options: PaginationOptions | undefined, ctx: ExecutionContext): PaginationQuery => {
    const defaultLimit = options?.defaultLimit ?? 20;
    const maxLimit = options?.maxLimit ?? 100;

    const schema = z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(maxLimit).default(defaultLimit),
    });

    const { query } = ctx.switchToHttp().getRequest<Request>();
    const parsed = schema.safeParse({ page: query.page, limit: query.limit });
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      );
    }

    const { page, limit } = parsed.data;
    return { page, limit, offset: (page - 1) * limit };
  },
);
