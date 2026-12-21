import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CollectionsController } from './collections.controller';
import { CollectionsService } from './collections.service';
@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET || 'dev-only-secret-change-me' })],
  controllers: [CollectionsController], providers: [CollectionsService],
})
export class CollectionsModule {}
