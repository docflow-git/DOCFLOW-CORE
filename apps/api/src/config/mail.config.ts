import { registerAs } from "@nestjs/config";

/** Email is sent through Azure Communication Services Email (the only driver). Real values go in .env.local, never in git. */
export default registerAs("mail", () => ({
  azure: {
    connectionString: process.env.AZURE_EMAIL_CONNECTION_STRING ?? "",
    senderAddress: process.env.AZURE_EMAIL_SENDER_ADDRESS ?? "",
    pollTimeoutMs: Math.max(1, Number(process.env.AZURE_EMAIL_POLL_TIMEOUT_SECONDS ?? 10)) * 1000,
  },
}));
