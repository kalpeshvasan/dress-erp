import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDesignDto } from './designs.dto';
@Injectable()
export class DesignsService {
  constructor(private prisma: PrismaService) {}
  findAll() { return this.prisma.design.findMany({ orderBy: { createdAt: 'desc' } }); }
  create(dto: CreateDesignDto) { return this.prisma.design.create({ data: dto as any }); }
}
