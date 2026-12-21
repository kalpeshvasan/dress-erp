import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateOrderDto,
  UpdateOrderDto,
  UpdateOrderStatusDto,
} from './orders.dto';
@Injectable()
export class OrdersService {
  constructor(private prisma: PrismaService) {}
  findAll() {
    return this.prisma.order.findMany({
      include: {
        customer: { select: { name: true, phone: true, address: true } },
        items: { include: { dress: { select: { name: true, dressCode: true } } } },
        payments: { orderBy: { paidAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: CreateOrderDto) {
    const totalAmount = dto.items.reduce(
      (total, item) => total + item.quantity * item.unitPrice,
      0,
    );
    if (dto.advancePayment > totalAmount) {
      throw new BadRequestException('Advance payment cannot exceed the order total');
    }

    return this.prisma.$transaction(async (transaction) => {
      const dressCodes = [...new Set(dto.items.map((item) => item.dressCode))];
      const dresses = await transaction.dress.findMany({
        where: { dressCode: { in: dressCodes } },
        select: { id: true, dressCode: true },
      });
      const dressIds = new Map(dresses.map((dress) => [dress.dressCode, dress.id]));
      const missingCodes = dressCodes.filter((code) => !dressIds.has(code));
      if (missingCodes.length) {
        throw new BadRequestException(
          `Unknown dress code${missingCodes.length > 1 ? 's' : ''}: ${missingCodes.join(', ')}`,
        );
      }

      const customer = dto.customer.phone
        ? await transaction.customer.findFirst({
            where: { phone: dto.customer.phone },
          })
        : null;
      const party = customer
        ? await transaction.customer.update({
            where: { id: customer.id },
            data: {
              name: dto.customer.name.trim(),
              address: dto.customer.address || null,
            },
          })
        : await transaction.customer.create({
            data: {
              name: dto.customer.name.trim(),
              phone: dto.customer.phone || null,
              address: dto.customer.address || null,
            },
          });

      const orderDate = new Date(dto.orderDate);
      const orderNumber = `ORD-${orderDate
        .toISOString()
        .slice(0, 10)
        .replaceAll('-', '')}-${randomUUID().slice(0, 8).toUpperCase()}`;

      return transaction.order.create({
        data: {
          orderNumber,
          customerId: party.id,
          orderDate,
          deliveryDate: dto.deliveryDate ? new Date(dto.deliveryDate) : null,
          dueDate: dto.dueDate
            ? new Date(dto.dueDate)
            : dto.deliveryDate
              ? new Date(dto.deliveryDate)
              : null,
          deliveryAddress: dto.deliveryAddress || null,
          status: dto.status,
          totalAmount,
          notes: dto.notes || null,
          referenceImages: dto.referenceImages ?? [],
          items: {
            create: dto.items.map((item) => ({
              dressId: dressIds.get(item.dressCode)!,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
            })),
          },
          payments:
            dto.advancePayment > 0
              ? {
                  create: {
                    amount: dto.advancePayment,
                    mode: dto.paymentMode,
                  },
                }
              : undefined,
        },
        include: {
          customer: { select: { name: true, phone: true, address: true } },
          items: { include: { dress: { select: { name: true, dressCode: true } } } },
          payments: true,
        },
      });
    });
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Order not found');
    return this.prisma.order.update({
      where: { id },
      data: { status: dto.status },
    });
  }

  async update(id: string, dto: UpdateOrderDto) {
    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.order.findUnique({
        where: { id },
        include: { payments: { select: { amount: true } } },
      });
      if (!existing) throw new NotFoundException('Order not found');

      const dressCodes = [...new Set(dto.items.map((item) => item.dressCode))];
      const dresses = await transaction.dress.findMany({
        where: { dressCode: { in: dressCodes } },
        select: { id: true, dressCode: true },
      });
      const dressIds = new Map(dresses.map((dress) => [dress.dressCode, dress.id]));
      const missingCodes = dressCodes.filter((code) => !dressIds.has(code));
      if (missingCodes.length) {
        throw new BadRequestException(
          `Unknown dress code${missingCodes.length > 1 ? 's' : ''}: ${missingCodes.join(', ')}`,
        );
      }

      const totalAmount = dto.items.reduce(
        (total, item) => total + item.quantity * item.unitPrice,
        0,
      );
      const amountReceived = existing.payments.reduce(
        (total, payment) => total + Number(payment.amount),
        0,
      );
      if (totalAmount < amountReceived) {
        throw new BadRequestException(
          'Order total cannot be less than payments already received',
        );
      }

      const customer = await transaction.customer.update({
        where: { id: existing.customerId },
        data: {
          name: dto.customer.name.trim(),
          phone: dto.customer.phone || null,
          address: dto.customer.address || null,
        },
      });

      await transaction.orderItem.deleteMany({ where: { orderId: id } });
      return transaction.order.update({
        where: { id },
        data: {
          customerId: customer.id,
          orderDate: new Date(dto.orderDate),
          deliveryDate: dto.deliveryDate ? new Date(dto.deliveryDate) : null,
          dueDate: dto.dueDate
            ? new Date(dto.dueDate)
            : dto.deliveryDate
              ? new Date(dto.deliveryDate)
              : null,
          deliveryAddress: dto.deliveryAddress || null,
          status: dto.status,
          totalAmount,
          notes: dto.notes || null,
          items: {
            create: dto.items.map((item) => ({
              dressId: dressIds.get(item.dressCode)!,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
            })),
          },
        },
        include: {
          customer: { select: { name: true, phone: true, address: true } },
          items: { include: { dress: { select: { name: true, dressCode: true } } } },
          payments: { orderBy: { paidAt: 'asc' } },
        },
      });
    });
  }

  async remove(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { payments: { select: { id: true }, take: 1 } },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.payments.length) {
      throw new BadRequestException(
        'This order has payment records and cannot be deleted. Cancel the order to preserve its payment history.',
      );
    }

    return this.prisma.order.delete({ where: { id } });
  }
}
