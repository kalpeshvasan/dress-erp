import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET || 'dev-only-secret-change-me' })],
  controllers: [PaymentsController], providers: [PaymentsService],
})
export class PaymentsModule {}
