import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { CreateDressDto } from './dto/create-dress.dto';
import { UpdateDressDto } from './dto/update-dress.dto';

@Injectable()
export class DressesService {
  constructor(private prisma: PrismaService) {}

  // CREATE DRESS
  async create(createDressDto: CreateDressDto) {
    const existing = await this.prisma.dress.findUnique({
      where: { dressCode: createDressDto.dressCode },
    });

    if (existing) {
      throw new ConflictException('Dress code already exists');
    }

    return this.prisma.dress.create({
      data: createDressDto,
    });
  }

  // GET ALL DRESSES + SEARCH + FILTER
  async findAll(query: Record<string, string | undefined> = {}) {
    const {
      search,
      category,
      fabric,
      stock,
      page = 1,
      limit = 10,
    } = query;

    const pageNumber = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));

    const filters: Prisma.DressWhereInput[] = [];

    if (search) {
      filters.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { dressCode: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (category) filters.push({ category });
    if (fabric) filters.push({ fabricType: fabric });

    if (stock === 'in-stock') {
      filters.push({
        inventory: { is: { availableQuantity: { gt: 0 } } },
      });
    }

    if (stock === 'out-of-stock') {
      filters.push({
        OR: [
          { inventory: { is: { availableQuantity: 0 } } },
          { inventory: { is: null } },
        ],
      });
    }

    const where: Prisma.DressWhereInput = { AND: filters };

    const [data, total] = await Promise.all([
      this.prisma.dress.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (pageNumber - 1) * pageSize,
        take: pageSize,
      }),

      this.prisma.dress.count({ where }),
    ]);

    return {
      data,
      total,
      page: pageNumber,
      limit: pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  // GET SINGLE DRESS
  async findOne(id: string) {
    const dress = await this.prisma.dress.findUnique({
      where: { id },
    });

    if (!dress) {
      throw new NotFoundException('Dress not found');
    }

    return dress;
  }

  // UPDATE DRESS
  async update(id: string, updateDressDto: UpdateDressDto) {
    await this.findOne(id);

    if (updateDressDto.dressCode) {
      const existing = await this.prisma.dress.findFirst({
        where: {
          dressCode: updateDressDto.dressCode,
          NOT: { id },
        },
      });

      if (existing) {
        throw new ConflictException('Dress code already exists');
      }
    }

    return this.prisma.dress.update({
      where: { id },
      data: updateDressDto,
    });
  }

  // DELETE DRESS
  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.dress.delete({
      where: { id },
    });
  }
}