import { Injectable, NotFoundException } from '@nestjs/common';
import { PaymentDirection, StockMovementType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSupplierDto, UpdateSupplierDto } from './suppliers.dto';

const cents = (value: number | string | { toString(): string }) =>
  Math.round(Number(value) * 100);
const amount = (value: number) => value / 100;
const supplierKey = (name: string) => name.trim().toLocaleLowerCase();

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const [registered, purchases, payables] = await Promise.all([
      this.prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.stockMovement.findMany({
        where: {
          type: StockMovementType.PURCHASE,
          supplierName: { not: null },
        },
        include: { dress: { select: { dressCode: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.payable.findMany({
        include: { payments: { select: { amount: true, direction: true } } },
        orderBy: { dueDate: 'asc' },
      }),
    ]);

    const suppliers = new Map<
      string,
      {
        id: string | null;
        name: string;
        phone: string | null;
        email: string | null;
        address: string | null;
        gstNo: string | null;
        bankAccountHolder: string | null;
        bankName: string | null;
        bankAccountNumber: string | null;
        bankIfscCode: string | null;
        bankBranch: string | null;
        purchaseHistory: {
          id: string;
          date: Date;
          dressCode: string;
          dressName: string;
          quantity: number;
          unitCost: number | null;
          totalCost: number | null;
        }[];
        payableHistory: {
          id: string;
          description: string;
          totalAmount: number;
          paidAmount: number;
          remainingAmount: number;
          dueDate: Date;
        }[];
      }
    >();

    const getOrAdd = (name: string) => {
      const key = supplierKey(name);
      let supplier = suppliers.get(key);
      if (!supplier) {
        supplier = {
          id: null,
          name: name.trim(),
          phone: null,
          email: null,
          address: null,
          gstNo: null,
          bankAccountHolder: null,
          bankName: null,
          bankAccountNumber: null,
          bankIfscCode: null,
          bankBranch: null,
          purchaseHistory: [],
          payableHistory: [],
        };
        suppliers.set(key, supplier);
      }
      return supplier;
    };

    for (const supplier of registered) {
      const record = getOrAdd(supplier.name);
      record.id = supplier.id;
      record.name = supplier.name;
      record.phone = supplier.phone;
      record.email = supplier.email;
      record.address = supplier.address;
      record.gstNo = supplier.gstNo;
      record.bankAccountHolder = supplier.bankAccountHolder;
      record.bankName = supplier.bankName;
      record.bankAccountNumber = supplier.bankAccountNumber;
      record.bankIfscCode = supplier.bankIfscCode;
      record.bankBranch = supplier.bankBranch;
    }

    for (const purchase of purchases) {
      if (!purchase.supplierName) continue;
      const supplier = getOrAdd(purchase.supplierName);
      const unitCost =
        purchase.unitCost === null ? null : Number(purchase.unitCost);
      supplier.purchaseHistory.push({
        id: purchase.id,
        date: purchase.createdAt,
        dressCode: purchase.dress.dressCode,
        dressName: purchase.dress.name,
        quantity: purchase.quantity,
        unitCost,
        totalCost:
          unitCost === null ? null : unitCost * Math.abs(purchase.quantity),
      });
    }

    for (const payable of payables) {
      const supplier = getOrAdd(payable.supplierName);
      const totalCents = cents(payable.totalAmount);
      const paidCents = payable.payments
        .filter((payment) => payment.direction === PaymentDirection.GIVEN)
        .reduce((sum, payment) => sum + cents(payment.amount), 0);
      supplier.payableHistory.push({
        id: payable.id,
        description: payable.description,
        totalAmount: amount(totalCents),
        paidAmount: amount(paidCents),
        remainingAmount: amount(Math.max(0, totalCents - paidCents)),
        dueDate: payable.dueDate,
      });
    }

    return [...suppliers.values()]
      .map((supplier) => ({
        ...supplier,
        totalPurchases: supplier.purchaseHistory.reduce(
          (sum, purchase) => sum + (purchase.totalCost ?? 0),
          0,
        ),
        pendingPayments: supplier.payableHistory.reduce(
          (sum, payable) => sum + payable.remainingAmount,
          0,
        ),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async create(dto: CreateSupplierDto) {
    const name = dto.name.trim();
    const existing = await this.prisma.supplier.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    const data = {
      name,
      phone: dto.phone?.trim() || null,
      email: dto.email?.trim() || null,
      address: dto.address?.trim() || null,
      gstNo: dto.gstNo?.trim() || null,
      bankAccountHolder: dto.bankAccountHolder?.trim() || null,
      bankName: dto.bankName?.trim() || null,
      bankAccountNumber: dto.bankAccountNumber?.trim() || null,
      bankIfscCode: dto.bankIfscCode?.trim() || null,
      bankBranch: dto.bankBranch?.trim() || null,
    };
    return existing
      ? this.prisma.supplier.update({ where: { id: existing.id }, data })
      : this.prisma.supplier.create({ data });
  }

  async update(id: string, dto: UpdateSupplierDto) {
    const existing = await this.prisma.supplier.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Supplier not found');

    return this.prisma.supplier.update({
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
        ...(dto.gstNo !== undefined ? { gstNo: dto.gstNo.trim() || null } : {}),
        ...(dto.bankAccountHolder !== undefined
          ? { bankAccountHolder: dto.bankAccountHolder.trim() || null }
          : {}),
        ...(dto.bankName !== undefined
          ? { bankName: dto.bankName.trim() || null }
          : {}),
        ...(dto.bankAccountNumber !== undefined
          ? { bankAccountNumber: dto.bankAccountNumber.trim() || null }
          : {}),
        ...(dto.bankIfscCode !== undefined
          ? { bankIfscCode: dto.bankIfscCode.trim() || null }
          : {}),
        ...(dto.bankBranch !== undefined
          ? { bankBranch: dto.bankBranch.trim() || null }
          : {}),
      },
    });
  }

  async remove(id: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');

    return this.prisma.supplier.delete({ where: { id } });
  }
}
