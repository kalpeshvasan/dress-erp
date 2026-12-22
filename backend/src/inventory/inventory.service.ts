import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StockMovementType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateStockEntryDto,
  CreateStockMovementDto,
  UpdateInventoryItemDto,
} from './inventory.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const [dresses, movements] = await Promise.all([
      this.prisma.dress.findMany({
        where: { active: true },
        include: { inventory: true },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.stockMovement.findMany({
        include: { dress: { select: { id: true, dressCode: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      summary: {
        totalDressDesigns: dresses.length,
        totalAvailableDresses: dresses.reduce(
          (sum, dress) => sum + (dress.inventory?.availableQuantity ?? 0),
          0,
        ),
        reservedDresses: dresses.reduce(
          (sum, dress) => sum + (dress.inventory?.reservedQuantity ?? 0),
          0,
        ),
        soldDresses: movements.reduce(
          (sum, movement) =>
            sum +
            (movement.type === StockMovementType.SALE
              ? Math.abs(movement.quantity)
              : 0),
          0,
        ),
        lowStockDresses: dresses.filter(
          (dress) =>
            (dress.inventory?.availableQuantity ?? 0) <=
            (dress.inventory?.minimumQuantity ?? 0),
        ).length,
      },
      stock: dresses,
      movements,
    };
  }

  async addStock(dto: CreateStockEntryDto) {
    const stockEntryDate = new Date(dto.stockEntryDate);
    const manufacturingDate = dto.manufacturingDate
      ? new Date(dto.manufacturingDate)
      : undefined;

    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.dress.findUnique({
        where: { dressCode: dto.dressCode },
      });
      if (
        existing?.size &&
        dto.size &&
        existing.size.trim().toUpperCase() !== dto.size.trim().toUpperCase()
      ) {
        throw new BadRequestException(
          'A dress code can only have one size in the current inventory catalogue',
        );
      }
      const dress = existing
        ? await transaction.dress.update({
            where: { id: existing.id },
            data: {
              active: true,
              name: dto.name,
              ...(dto.category !== undefined ? { category: dto.category || null } : {}),
              ...(dto.size !== undefined ? { size: dto.size || null } : {}),
              manufacturingCost: dto.unitCost,
              ...(dto.sellingPrice !== undefined
                ? { sellingPrice: dto.sellingPrice }
                : {}),
              ...(dto.description !== undefined
                ? { description: dto.description || null }
                : {}),
              ...(dto.imageUrls?.length
                ? {
                    imageUrls: dto.imageUrls,
                    imageUrl: dto.imageUrls[0],
                  }
                : {}),
              stockAddedDate: stockEntryDate,
              ...(manufacturingDate ? { manufacturingDate } : {}),
            },
          })
        : await transaction.dress.create({
            data: {
              dressCode: dto.dressCode,
              name: dto.name,
              category: dto.category || null,
              size: dto.size || null,
              manufacturingCost: dto.unitCost,
              sellingPrice: dto.sellingPrice ?? 0,
              description: dto.description || null,
              imageUrls: dto.imageUrls ?? [],
              imageUrl: dto.imageUrls?.[0] ?? null,
              stockAddedDate: stockEntryDate,
              manufacturingDate,
            },
          });

      await transaction.inventory.upsert({
        where: { dressId: dress.id },
        create: { dressId: dress.id, availableQuantity: dto.quantity },
        update: { availableQuantity: { increment: dto.quantity } },
      });

      await transaction.stockMovement.create({
        data: {
          dressId: dress.id,
          type: StockMovementType.PURCHASE,
          quantity: dto.quantity,
          supplierName: dto.supplierName,
          unitCost: dto.unitCost,
          reference: `Stock entry ${stockEntryDate.toISOString().slice(0, 10)}`,
          note: dto.description || null,
          createdAt: stockEntryDate,
        },
      });

      return transaction.dress.findUnique({
        where: { id: dress.id },
        include: { inventory: true },
      });
    });
  }

  async update(id: string, dto: UpdateInventoryItemDto) {
    return this.prisma.$transaction(async (transaction) => {
      const dress = await transaction.dress.findUnique({
        where: { id },
        include: { inventory: true },
      });
      if (!dress || !dress.active) throw new NotFoundException('Dress not found');

      const currentAvailable = dress.inventory?.availableQuantity ?? 0;
      const newAvailable = dto.availableQuantity ?? currentAvailable;
      const adjustment = newAvailable - currentAvailable;

      if (dto.dressCode !== undefined && dto.dressCode !== dress.dressCode) {
        const codeInUse = await transaction.dress.findUnique({
          where: { dressCode: dto.dressCode },
          select: { id: true },
        });
        if (codeInUse) {
          throw new ConflictException('Dress code already exists');
        }
      }

      const updatedDress = await transaction.dress.update({
        where: { id },
        data: {
          ...(dto.dressCode !== undefined ? { dressCode: dto.dressCode } : {}),
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.category !== undefined ? { category: dto.category } : {}),
          ...(dto.size !== undefined ? { size: dto.size } : {}),
          ...(dto.unitCost !== undefined
            ? { manufacturingCost: dto.unitCost }
            : {}),
          ...(dto.sellingPrice !== undefined
            ? { sellingPrice: dto.sellingPrice }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
        },
      });

      const inventory = await transaction.inventory.upsert({
        where: { dressId: id },
        create: { dressId: id, availableQuantity: newAvailable },
        update:
          dto.availableQuantity !== undefined
            ? { availableQuantity: newAvailable }
            : {},
      });

      if (adjustment !== 0) {
        await transaction.stockMovement.create({
          data: {
            dressId: id,
            type: StockMovementType.ADJUSTMENT,
            quantity: adjustment,
            note: 'Inventory catalogue quantity edit',
          },
        });
      }

      return { ...updatedDress, inventory };
    });
  }

  async remove(id: string) {
    const dress = await this.prisma.dress.findUnique({ where: { id } });
    if (!dress || !dress.active) throw new NotFoundException('Dress not found');

    return this.prisma.dress.update({
      where: { id },
      data: { active: false },
    });
  }

  async recordMovement(dto: CreateStockMovementDto) {
    if (
      !Number.isInteger(dto.quantity) ||
      (dto.type === StockMovementType.ADJUSTMENT
        ? dto.quantity === 0
        : dto.quantity <= 0)
    ) {
      throw new BadRequestException(
        dto.type === StockMovementType.ADJUSTMENT
          ? 'Adjustment must be a non-zero whole number'
          : 'Quantity must be a positive whole number',
      );
    }

    return this.prisma.$transaction(async (transaction) => {
      const dress = await transaction.dress.findUnique({
        where: { id: dto.dressId },
        include: { inventory: true },
      });
      if (!dress) throw new NotFoundException('Dress not found');

      const inventory = await transaction.inventory.upsert({
        where: { dressId: dress.id },
        create: { dressId: dress.id },
        update: {},
      });
      const quantity = Math.abs(dto.quantity);
      let availableDelta = 0;
      let reservedDelta = 0;

      switch (dto.type) {
        case StockMovementType.OPENING:
        case StockMovementType.PURCHASE:
        case StockMovementType.PRODUCTION:
        case StockMovementType.RETURN:
          availableDelta = quantity;
          break;
        case StockMovementType.RESERVED:
        case StockMovementType.SALE:
        case StockMovementType.DAMAGE:
          availableDelta = -quantity;
          reservedDelta =
            dto.type === StockMovementType.RESERVED ? quantity : 0;
          break;
        case StockMovementType.RELEASED:
          availableDelta = quantity;
          reservedDelta = -quantity;
          break;
        case StockMovementType.ADJUSTMENT:
          availableDelta = dto.quantity;
          break;
        default:
          throw new BadRequestException('Unsupported stock movement type');
      }

      if (
        inventory.availableQuantity + availableDelta < 0 ||
        inventory.reservedQuantity + reservedDelta < 0
      ) {
        throw new BadRequestException(
          'Movement quantity exceeds the current available or reserved stock',
        );
      }

      const stockConstraint: {
        availableQuantity?: { gte: number };
        reservedQuantity?: { gte: number };
      } = {};
      if (availableDelta < 0) {
        stockConstraint.availableQuantity = { gte: -availableDelta };
      }
      if (reservedDelta < 0) {
        stockConstraint.reservedQuantity = { gte: -reservedDelta };
      }
      const changed = await transaction.inventory.updateMany({
        where: { dressId: dress.id, ...stockConstraint },
        data: {
          availableQuantity: { increment: availableDelta },
          reservedQuantity: { increment: reservedDelta },
        },
      });
      if (changed.count !== 1) {
        throw new BadRequestException(
          'Movement quantity exceeds the current available or reserved stock',
        );
      }
      const updated = await transaction.inventory.findUniqueOrThrow({
        where: { dressId: dress.id },
      });
      const movement = await transaction.stockMovement.create({
        data: {
          dressId: dress.id,
          type: dto.type,
          quantity:
            dto.type === StockMovementType.ADJUSTMENT
              ? dto.quantity
              : quantity,
          reference: dto.reference || null,
          note: dto.note || null,
        },
      });

      return { movement, inventory: updated };
    });
  }
}
