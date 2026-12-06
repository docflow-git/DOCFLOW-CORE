import type {z , ZodTypeAny } from "zod" 


export function ZodDto<S extends ZodTypeAny>(schema : S) {
     class SchemaDto  {
        static readonly schema : S =  schema ;
        constructor(...args : unknown[]) {}
     }

      return SchemaDto as unknown as { new (): z.infer<S>; readonly schema: S };
}


export const isZodDto = (metatype: unknown): metatype is { schema: ZodTypeAny } =>
  typeof metatype === "function" && "schema" in metatype && typeof (metatype as any).schema?.safeParse === "function";