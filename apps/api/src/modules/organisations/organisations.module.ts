import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { OwnerGuard } from "../../common/guards/owner.guard";
import { AccessModule } from "../access/access.module";
import { UsersModule } from "../users/users.module";
import { AdminOrganisationsController } from "./admin-organisations.controller";
import { AdminOrganisationsService } from "./admin-organisations.service";
import { MeOrganisationsController } from "./me-organisations.controller";
import { Organisation } from "./organisation.entity";
import { OrganisationsController } from "./organisations.controller";
import { OrganisationsRepository } from "./organisations.repository";
import { OrganisationsService } from "./organisations.service";

@Module({
  imports: [TypeOrmModule.forFeature([Organisation]), UsersModule, AccessModule],
  controllers: [OrganisationsController, MeOrganisationsController, AdminOrganisationsController],
  providers: [OrganisationsService, AdminOrganisationsService, OrganisationsRepository, OwnerGuard],
  exports: [OrganisationsService],
})
export class OrganisationsModule {}
