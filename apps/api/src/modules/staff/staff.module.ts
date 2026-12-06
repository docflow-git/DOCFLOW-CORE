import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { KeycloakAdminService } from "./keycloak-admin.service";
import { StaffInvitation } from "./staff-invitation.entity";
import staffConfig from "./staff.config";
import { StaffController } from "./staff.controller";
import { StaffService } from "./staff.service";

@Module({
  imports: [ConfigModule.forFeature(staffConfig), TypeOrmModule.forFeature([StaffInvitation])],
  controllers: [StaffController],
  providers: [KeycloakAdminService, StaffService],
})
export class StaffModule {}
