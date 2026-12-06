import { Inject, Injectable, Logger } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import mailConfig from "../../config/mail.config";
import { AzureEmailSender, type MailMessage, type MailSender } from "./senders";

export type { MailMessage } from "./senders";

/** Sends one email through Azure Communication Services. Throws when it is refused, so the caller can retry. */
@Injectable()
export class MailService {
  private readonly sender: MailSender;

  constructor(@Inject(mailConfig.KEY) cfg: ConfigType<typeof mailConfig>) {
    this.sender = new AzureEmailSender(cfg.azure);
    new Logger("Mail").log(`Email: Azure Communication Services (sender ${cfg.azure.senderAddress})`);
  }

  /** Returns the message / operation id. */
  send(msg: MailMessage): Promise<string> {
    return this.sender.send(msg);
  }
}
