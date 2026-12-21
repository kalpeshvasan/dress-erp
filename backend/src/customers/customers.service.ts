import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCustomerDto } from './customers.dto';
@Injectable()
export class CustomersService {
  constructor(private prisma: PrismaService) {}
  findAll() { return this.prisma.customer.findMany({ orderBy: { createdAt: 'desc' } }); }
  create(dto: CreateCustomerDto) { return this.prisma.customer.create({ data: dto as any }); }
}
