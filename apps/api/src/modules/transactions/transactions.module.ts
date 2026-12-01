import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { TransactionRecorderService } from "./transaction-recorder.service";
import { Transaction } from "./transaction.entity";
import { TransactionsController } from "./transactions.controller";
import { TransactionsRepository } from "./transactions.repository";
import { TransactionsService } from "./transactions.service";

@Module({
  imports: [TypeOrmModule.forFeature([Transaction])],
  controllers: [TransactionsController],
  providers: [TransactionsService, TransactionsRepository, TransactionRecorderService],
  exports: [TransactionRecorderService],
})
export class TransactionsModule {}
