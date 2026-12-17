import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { UsersModule } from "../users/users.module";
import { AdminMembersController } from "./admin-members.controller";
import { InternalMembersController } from "./internal-members.controller";
import { InvitationsService } from "./invitations.service";
import membersConfig from "./members.config";
import { InvitationsController, OrganisationMembersController } from "./members.controller";
import { MembersService } from "./members.service";

/** Organisation members and invitations. Core is the source of truth; products receive member.* events and sync daily. */
@Module({
  imports: [ConfigModule.forFeature(membersConfig), UsersModule],
  controllers: [OrganisationMembersController, InvitationsController, InternalMembersController, AdminMembersController],
  providers: [MembersService, InvitationsService],
  exports: [MembersService],
})
export class MembersModule {}
