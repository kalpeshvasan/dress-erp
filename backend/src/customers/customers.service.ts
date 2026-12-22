import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCustomerDto, UpdateCustomerDto } from './customers.dto';

const cents = (value: number | string | { toString(): string }) =>
  Math.round(Number(value) * 100);
const amount = (value: number) => value / 100;

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const customers = await this.prisma.customer.findMany({
      include: {
        orders: {
          include: { payments: { orderBy: { paidAt: 'desc' } } },
          orderBy: { orderDate: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return customers.map((customer) => {
      const orders = customer.orders.map((order) => {
        const totalCents = cents(order.totalAmount);
        const receivedCents = order.payments.reduce(
          (sum, payment) => sum + cents(payment.amount),
          0,
        );
        return {
          id: order.id,
          orderNumber: order.orderNumber,
          orderDate: order.orderDate,
          dueDate: order.dueDate ?? order.deliveryDate,
          status: order.status,
          totalAmount: amount(totalCents),
          receivedAmount: amount(receivedCents),
          pendingAmount:
            order.status === OrderStatus.CANCELLED
              ? 0
              : amount(Math.max(0, totalCents - receivedCents)),
          payments: order.payments.map((payment) => ({
            id: payment.id,
            amount: Number(payment.amount),
            paymentDate: payment.paidAt,
            paymentMethod: payment.mode,
            referenceNumber: payment.reference,
            notes: payment.note,
          })),
        };
      });
      const outstandingCents = orders.reduce(
        (sum, order) => sum + cents(order.pendingAmount),
        0,
      );
      const transactionHistory = orders.flatMap((order) =>
        order.payments.map((payment) => ({
          ...payment,
          orderNumber: order.orderNumber,
        })),
      );

      return {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        orderHistory: orders,
        outstandingBalance: amount(outstandingCents),
        transactionHistory,
        createdAt: customer.createdAt,
      };
    });
  }

  findOptions() {
    return this.prisma.customer.findMany({
      select: { id: true, name: true, phone: true, address: true },
      orderBy: { name: 'asc' },
    });
  }

  create(dto: CreateCustomerDto) {
    return this.prisma.customer.create({
      data: {
        name: dto.name.trim(),
        phone: dto.phone?.trim() || null,
        email: dto.email?.trim() || null,
        address: dto.address?.trim() || null,
      },
    });
  }

  async update(id: string, dto: UpdateCustomerDto) {
    const existing = await this.prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Customer not found');

    return this.prisma.customer.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.phone !== undefined
          ? { phone: dto.phone.trim() || null }
          : {}),
        ...(dto.email !== undefined
          ? { email: dto.email.trim() || null }
          : {}),
        ...(dto.address !== undefined
          ? { address: dto.address.trim() || null }
          : {}),
      },
    });
  }
}
