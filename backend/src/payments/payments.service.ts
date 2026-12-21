import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto } from './payments.dto';
@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService) {}
  findAll() { return this.prisma.payment.findMany({ orderBy: { paidAt: 'desc' } }); }
  create(dto: CreatePaymentDto) { return this.prisma.payment.create({ data: dto as any }); }
}
