import { SetMetadata } from "@nestjs/common";

export const SKIP_RESPONSE_TRANSFORM_KEY = "skipResponseTransform";

/** Return the handler's value as-is, without the { data, meta } envelope (health probes, webhooks). */
export const SkipResponseTransform = () => SetMetadata(SKIP_RESPONSE_TRANSFORM_KEY, true);
