import { Module } from "@nestjs/common";
import { ConfigType } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import databaseConfig from "../config/database.config";

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [databaseConfig.KEY],
      useFactory: (db: ConfigType<typeof databaseConfig>) => ({
        type: "postgres" as const,
        url: db.url,
        ssl: db.ssl ? { rejectUnauthorized: true } : false,
        extra: { max: db.poolMax },
        logging: db.logging,
        autoLoadEntities: true,
        synchronize: false, 
      }),
    }),
  ],
})
export class DatabaseModule {}
