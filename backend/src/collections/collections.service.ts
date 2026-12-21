import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCollectionDto } from './collections.dto';
@Injectable()
export class CollectionsService {
  constructor(private prisma: PrismaService) {}
  findAll() {
    return this.prisma.collection.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        dresses: {
          include: { dress: true },
        },
      },
    });
  }
  create(dto: CreateCollectionDto) { return this.prisma.collection.create({ data: dto as any }); }
}
