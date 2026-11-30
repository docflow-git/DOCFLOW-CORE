import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import authConfig from "./auth.config";
import { KeycloakJwtService } from "./keycloak-jwt.service";

@Module({
  imports: [ConfigModule.forFeature(authConfig)],
  providers: [KeycloakJwtService],
  exports: [KeycloakJwtService],
})
export class AuthModule {}
