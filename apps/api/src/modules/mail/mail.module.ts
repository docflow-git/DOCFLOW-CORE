import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import mailConfig from "../../config/mail.config";
import { EmailDispatcher } from "./email-dispatcher.service";
import { MailService } from "./mail.service";
import { PaymentEmailService } from "./payment-email.service";

@Module({
  imports: [ConfigModule.forFeature(mailConfig)],
  providers: [MailService, PaymentEmailService, EmailDispatcher],
  exports: [PaymentEmailService],
})
export class MailModule {}
