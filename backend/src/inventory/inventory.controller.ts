import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateStockEntryDto,
  CreateStockMovementDto,
} from './inventory.dto';
import { InventoryService } from './inventory.service';
@ApiTags('inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  findAll() {
    return this.inventoryService.findAll();
  }

  @Post('stock')
  addStock(@Body() dto: CreateStockEntryDto) {
    return this.inventoryService.addStock(dto);
  }

  @Post('movements')
  recordMovement(@Body() dto: CreateStockMovementDto) {
    return this.inventoryService.recordMovement(dto);
  }
}
