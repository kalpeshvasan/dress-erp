import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentsService } from './payments.service';
import {
  CreatePayableDto,
  CreatePayablePaymentDto,
  CreatePaymentDto,
} from './payments.dto';
@ApiTags('payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private service: PaymentsService) {}

  @Get('overview')
  findOverview() {
    return this.service.findOverview();
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post('payables')
  createPayable(@Body() dto: CreatePayableDto) {
    return this.service.createPayable(dto);
  }

  @Post('payables/:id/payments')
  recordPayablePayment(
    @Param('id') id: string,
    @Body() dto: CreatePayablePaymentDto,
  ) {
    return this.service.recordPayablePayment(id, dto);
  }

  @Post()
  create(@Body() dto: CreatePaymentDto) {
    return this.service.create(dto);
  }
}
