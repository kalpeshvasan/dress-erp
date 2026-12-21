import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, PaymentDirection } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreatePayableDto,
  CreatePayablePaymentDto,
  CreatePaymentDto,
} from './payments.dto';

const moneyInCents = (value: number | string | { toString(): string }) =>
  Math.round(Number(value) * 100);
const moneyFromCents = (value: number) => value / 100;

function paymentStatus(
  remaining: number,
  paid: number,
  dueDate: Date | null,
): 'PAID' | 'PARTIALLY_PAID' | 'PENDING' | 'OVERDUE' {
  if (remaining <= 0) return 'PAID';
  if (dueDate && dueDate.getTime() < new Date().setHours(0, 0, 0, 0)) {
    return 'OVERDUE';
  }
  return paid > 0 ? 'PARTIALLY_PAID' : 'PENDING';
}

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.payment.findMany({ orderBy: { paidAt: 'desc' } });
  }

  async findOverview() {
    const [orders, payables, payments] = await Promise.all([
      this.prisma.order.findMany({
        where: { status: { not: OrderStatus.CANCELLED } },
        include: {
          customer: { select: { name: true } },
          payments: { select: { amount: true } },
        },
        orderBy: { orderDate: 'desc' },
      }),
      this.prisma.payable.findMany({
        include: { payments: { select: { amount: true } } },
        orderBy: { dueDate: 'asc' },
      }),
      this.prisma.payment.findMany({
        include: {
          order: { include: { customer: { select: { name: true } } } },
          payable: { select: { supplierName: true } },
        },
        orderBy: { paidAt: 'desc' },
      }),
    ]);

    return {
      toReceive: orders.map((order) => {
        const totalCents = moneyInCents(order.totalAmount);
        const receivedCents = order.payments.reduce(
          (sum, payment) => sum + moneyInCents(payment.amount),
          0,
        );
        const pendingCents = Math.max(0, totalCents - receivedCents);
        const dueDate = order.dueDate ?? order.deliveryDate;
        return {
          id: order.id,
          partyName: order.customer.name,
          orderId: order.orderNumber,
          totalAmount: moneyFromCents(totalCents),
          receivedAmount: moneyFromCents(receivedCents),
          pendingAmount: moneyFromCents(pendingCents),
          dueDate,
          paymentStatus: paymentStatus(
            moneyFromCents(pendingCents),
            moneyFromCents(receivedCents),
            dueDate,
          ),
        };
      }),
      toGive: payables.map((payable) => {
        const totalCents = moneyInCents(payable.totalAmount);
        const paidCents = payable.payments.reduce(
          (sum, payment) => sum + moneyInCents(payment.amount),
          0,
        );
        const remainingCents = Math.max(0, totalCents - paidCents);
        const paidAmount = moneyFromCents(paidCents);
        return {
          id: payable.id,
          supplierName: payable.supplierName,
          description: payable.description,
          totalAmount: moneyFromCents(totalCents),
          paidAmount,
          remainingAmount: moneyFromCents(remainingCents),
          dueDate: payable.dueDate,
          paymentStatus: paymentStatus(
            moneyFromCents(remainingCents),
            paidAmount,
            payable.dueDate,
          ),
        };
      }),
      history: payments.map((payment) => ({
        transactionId: payment.id,
        partyName:
          payment.partyName ??
          payment.order?.customer.name ??
          payment.payable?.supplierName ??
          '—',
        transactionType:
          payment.direction === PaymentDirection.RECEIVED ? 'RECEIVED' : 'GIVEN',
        amount: Number(payment.amount),
        paymentDate: payment.paidAt,
        paymentMethod: payment.mode,
        referenceNumber: payment.reference,
        notes: payment.note,
      })),
    };
  }

  async create(dto: CreatePaymentDto) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
      include: {
        customer: { select: { name: true } },
        payments: { select: { amount: true } },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestException('Cannot receive payment for a cancelled order');
    }

    const receivedCents = order.payments.reduce(
      (sum, payment) => sum + moneyInCents(payment.amount),
      0,
    );
    if (
      receivedCents + moneyInCents(dto.amount) >
      moneyInCents(order.totalAmount)
    ) {
      throw new BadRequestException(
        'Payment cannot exceed the remaining order balance',
      );
    }

    return this.prisma.payment.create({
      data: {
        orderId: order.id,
        direction: PaymentDirection.RECEIVED,
        partyName: order.customer.name,
        amount: dto.amount,
        mode: dto.mode,
        paidAt: dto.paidAt ? new Date(dto.paidAt) : undefined,
        reference: dto.reference || null,
        note: dto.note || null,
      },
    });
  }

  createPayable(dto: CreatePayableDto) {
    return this.prisma.payable.create({
      data: {
        supplierName: dto.supplierName.trim(),
        description: dto.description.trim(),
        totalAmount: dto.totalAmount,
        dueDate: new Date(dto.dueDate),
      },
    });
  }

  async recordPayablePayment(id: string, dto: CreatePayablePaymentDto) {
    return this.prisma.$transaction(async (transaction) => {
      const payable = await transaction.payable.findUnique({
        where: { id },
        include: { payments: { select: { amount: true } } },
      });
      if (!payable) throw new NotFoundException('Payable record not found');

      const paidCents = payable.payments.reduce(
        (sum, payment) => sum + moneyInCents(payment.amount),
        0,
      );
      if (
        paidCents + moneyInCents(dto.amount) >
        moneyInCents(payable.totalAmount)
      ) {
        throw new BadRequestException(
          'Payment cannot exceed the remaining payable balance',
        );
      }

      return transaction.payment.create({
        data: {
          payableId: payable.id,
          direction: PaymentDirection.GIVEN,
          partyName: payable.supplierName,
          amount: dto.amount,
          mode: dto.mode,
          paidAt: dto.paidAt ? new Date(dto.paidAt) : undefined,
          reference: dto.reference || null,
          note: dto.note || null,
        },
      });
    });
  }
}
