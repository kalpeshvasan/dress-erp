import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DesignsController } from './designs.controller';
import { DesignsService } from './designs.service';
@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET || 'dev-only-secret-change-me' })],
  controllers: [DesignsController], providers: [DesignsService],
})
export class DesignsModule {}
