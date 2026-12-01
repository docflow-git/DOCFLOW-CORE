import { EmailClient, type EmailMessage } from "@azure/communication-email";

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
}

/** One way of delivering mail. `send` resolves with a message / operation id, and throws when the email was refused. */
export interface MailSender {
  send(msg: MailMessage): Promise<string>;
}

export interface AzureSettings { connectionString: string; senderAddress: string; pollTimeoutMs: number }

/** Minimal shape of Azure's EmailClient that we use (lets tests pass a fake). */
export type AzureEmailClientLike = Pick<EmailClient, "beginSend">;

/** Azure Communication Services Email. */
export class AzureEmailSender implements MailSender {
  private readonly client: AzureEmailClientLike;

  constructor(private readonly cfg: AzureSettings, client?: AzureEmailClientLike) {
    if (!client && (!cfg.connectionString || !cfg.senderAddress)) {
      throw new Error("Email needs AZURE_EMAIL_CONNECTION_STRING and AZURE_EMAIL_SENDER_ADDRESS");
    }
    this.client = client ?? new EmailClient(cfg.connectionString);
  }

  async send(msg: MailMessage): Promise<string> {
    const message: EmailMessage = {
      senderAddress: this.cfg.senderAddress,
      recipients: { to: [{ address: msg.to }] },
      content: { subject: msg.subject, plainText: msg.text, html: msg.html },
      ...(msg.attachments?.length
        ? { attachments: msg.attachments.map((a) => ({ name: a.filename, contentType: a.contentType, contentInBase64: a.content.toString("base64") })) }
        : {}),
    };

    // beginSend returns once Azure has accepted the request; polling then waits for the final delivery result.
    const poller = await this.client.beginSend(message);
    try {
      const result = await poller.pollUntilDone({ abortSignal: AbortSignal.timeout(this.cfg.pollTimeoutMs) });
      if (result.status !== "Succeeded") {
        throw new Error(`Azure email ${result.status ?? "failed"}: ${result.error?.message ?? "no details"}`);
      }
      return result.id ?? "azure";
    } catch (e) {
      // No final answer in time: Azure already accepted the email, so do not fail (a retry would send it twice).
      if (e instanceof Error && e.name === "AbortError") return "azure-pending";
      throw e;
    }
  }
}
