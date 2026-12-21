import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateEmployeeLeaveDto,
  UpdateLeaveStatusDto,
} from './employee-leaves.dto';

@ApiTags('employee-leaves')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('employee-leaves')
export class EmployeeLeavesController {
  constructor(private prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.employeeLeave.findMany({
      include: { employee: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  create(@Body() body: CreateEmployeeLeaveDto) {
    const startDate = new Date(body.startDate);
    const endDate = new Date(body.endDate);
    if (endDate < startDate) {
      throw new BadRequestException('Leave end date cannot be before start date');
    }

    const startUtc = Date.UTC(
      startDate.getUTCFullYear(),
      startDate.getUTCMonth(),
      startDate.getUTCDate(),
    );
    const endUtc = Date.UTC(
      endDate.getUTCFullYear(),
      endDate.getUTCMonth(),
      endDate.getUTCDate(),
    );
    const totalDays = Math.floor((endUtc - startUtc) / 86_400_000) + 1;

    return this.prisma.employeeLeave.create({
      data: {
        employeeId: body.employeeId,
        leaveType: body.leaveType,
        startDate,
        endDate,
        totalDays,
        reason: body.reason,
      },
      include: { employee: true },
    });
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() body: UpdateLeaveStatusDto,
  ) {
    return this.prisma.employeeLeave.update({
      where: { id },
      data: { status: body.status },
      include: { employee: true },
    });
  }
}
