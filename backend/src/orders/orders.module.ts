import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET || 'dev-only-secret-change-me' })],
  controllers: [OrdersController], providers: [OrdersService],
})
export class OrdersModule {}
