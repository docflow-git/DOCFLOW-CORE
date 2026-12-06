import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { UsersModule } from "../users/users.module";
import { AdminOrganisationsController } from "./admin-organisations.controller";
import { AdminOrganisationsService } from "./admin-organisations.service";
import { Organisation } from "./organisation.entity";
import { OrganisationsController } from "./organisations.controller";
import { OrganisationsRepository } from "./organisations.repository";
import { OrganisationsService } from "./organisations.service";

@Module({
  imports: [TypeOrmModule.forFeature([Organisation]), UsersModule],
  controllers: [OrganisationsController, AdminOrganisationsController],
  providers: [OrganisationsService, AdminOrganisationsService, OrganisationsRepository],
  exports: [OrganisationsService],
})
export class OrganisationsModule {}
