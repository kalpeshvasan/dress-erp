import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExpenseDto } from './expenses.dto';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.expense.findMany({
      orderBy: { expenseDate: 'desc' },
    });
  }

  create(dto: CreateExpenseDto) {
    return this.prisma.expense.create({
      data: {
        title: dto.title.trim(),
        category: dto.category,
        amount: dto.amount,
        expenseDate: new Date(dto.expenseDate),
        paymentMethod: dto.paymentMethod,
        paidTo: dto.paidTo?.trim() || null,
        description: dto.description?.trim() || null,
        receiptUrl: dto.receiptUrl || null,
      },
    });
  }
}
