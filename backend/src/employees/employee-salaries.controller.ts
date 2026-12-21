import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateEmployeeSalaryDto,
  UpdateSalaryStatusDto,
} from './employee-salaries.dto';

@ApiTags('employee-salaries')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('employee-salaries')
export class EmployeeSalariesController {
  constructor(private prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.employeeSalary.findMany({
      include: { employee: true },
      orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  @Post()
  create(@Body() body: CreateEmployeeSalaryDto) {
    const bonus = body.bonus ?? 0;
    const advanceSalary = body.advanceSalary ?? 0;
    const deductions = body.deductions ?? 0;
    return this.prisma.employeeSalary.create({
      data: {
        employeeId: body.employeeId,
        basicSalary: body.basicSalary,
        bonus,
        advanceSalary,
        deductions,
        netSalary: body.basicSalary + bonus - advanceSalary - deductions,
        paymentDate: new Date(body.paymentDate),
        status: body.status ?? 'PENDING',
      },
      include: { employee: true },
    });
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() body: UpdateSalaryStatusDto,
  ) {
    return this.prisma.employeeSalary.update({
      where: { id },
      data: { status: body.status },
      include: { employee: true },
    });
  }
}
