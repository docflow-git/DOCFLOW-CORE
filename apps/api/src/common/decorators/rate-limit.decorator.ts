import { SetMetadata } from "@nestjs/common";

export const ORG_CREATE_LIMIT_KEY = "rateLimit:orgCreate";
export const BILLING_LIMIT_KEY = "rateLimit:billing";

/** Extra hourly cap per user (RL_ORG_CREATE_PER_HOUR). For POST /v1/organisations. Counts on top of the normal write limit. */
export const OrgCreateLimit = () => SetMetadata(ORG_CREATE_LIMIT_KEY, true);

/** Extra per-minute cap per organisation (RL_BILLING_PER_MIN), keyed "o:<orgId>". Counts on top of the normal limit. */
export const BillingLimit = () => SetMetadata(BILLING_LIMIT_KEY, true);

export const INVITE_LIMIT_KEY = "rateLimit:invite";

/** Extra per-minute cap per service client (RL_INVITE_PER_MIN, default 60), keyed "c:<azp>". For POST /v1/internal/users/invite. */
export const InviteLimit = () => SetMetadata(INVITE_LIMIT_KEY, true);
