import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExpenseDto } from './expenses.dto';
@Injectable()
export class ExpensesService {
  constructor(private prisma: PrismaService) {}
  findAll() { return this.prisma.expense.findMany({ orderBy: { createdAt: 'desc' } }); }
  create(dto: CreateExpenseDto) { return this.prisma.expense.create({ data: dto as any }); }
}
