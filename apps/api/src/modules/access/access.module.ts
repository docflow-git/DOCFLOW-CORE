import { Module } from "@nestjs/common";
import { OrganisationAccessController } from "./organisation-access.controller";
import { OrganisationAccessRepository } from "./organisation-access.repository";
import { OrganisationAccessService } from "./organisation-access.service";

/** What products may know about an organisation and its subscription to them. Shared by /access, entitlements, by-sub and /me/organisations. */
@Module({
  controllers: [OrganisationAccessController],
  providers: [OrganisationAccessRepository, OrganisationAccessService],
  exports: [OrganisationAccessRepository, OrganisationAccessService],
})
export class AccessModule {}
