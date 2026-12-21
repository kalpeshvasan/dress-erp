import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { InventoryController } from "./inventory.controller";
import { InventoryService } from "./inventory.service";
@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || "dev-only-secret-change-me",
    }),
  ],
  controllers: [InventoryController],
  providers: [InventoryService],
})
export class InventoryModule {}
