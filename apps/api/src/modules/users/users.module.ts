import { Module } from "@nestjs/common";
import { ConfigModule, type ConfigType } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AccessModule } from "../access/access.module";
import keycloakCustomerConfig from "../../config/keycloak-customer.config";
import { KeycloakAdminService } from "../staff/keycloak-admin.service";
import { AdminUsersController } from "./admin-users.controller";
import { InternalUsersController } from "./internal-users.controller";
import { CUSTOMER_KEYCLOAK, InviteService } from "./invite.service";
import { User } from "./user.entity";
import { UsersService } from "./users.service";

@Module({
  imports: [ConfigModule.forFeature(keycloakCustomerConfig), TypeOrmModule.forFeature([User]), AccessModule],
  controllers: [AdminUsersController, InternalUsersController],
  providers: [
    UsersService,
    InviteService,
    // A second KeycloakAdminService, for the customer realm (docflow) as the core-api service account. The staff one stays on docflow-admin.
    { provide: CUSTOMER_KEYCLOAK, inject: [keycloakCustomerConfig.KEY], useFactory: (cfg: ConfigType<typeof keycloakCustomerConfig>) => new KeycloakAdminService(cfg) },
  ],
  exports: [TypeOrmModule, UsersService, CUSTOMER_KEYCLOAK],
})
export class UsersModule {}
