import { ArgumentMetadata, Injectable, PipeTransform } from "@nestjs/common";
import { isZodDto } from "./zod-dto";


@Injectable()
export class ZodValidationPipe implements PipeTransform {
  transform(value: unknown, { metatype, type }: ArgumentMetadata): unknown {
    if (type === "custom" || !isZodDto(metatype)) return value;
    return metatype.schema.parse(value);
  }
}
