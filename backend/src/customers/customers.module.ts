import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';
@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET || 'dev-only-secret-change-me' })],
  controllers: [CustomersController], providers: [CustomersService],
})
export class CustomersModule {}
