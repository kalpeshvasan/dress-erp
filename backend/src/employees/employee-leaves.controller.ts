import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
@ApiTags('employee-leaves')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('employee-leaves')
export class EmployeeLeavesController {
  constructor(private prisma: PrismaService) {}
  @Get() findAll() { return this.prisma.employeeLeave.findMany({ include: { employee: true }, orderBy: { createdAt: 'desc' } }); }
  @Post() create(@Body() body: { employeeId: string; startDate: string; endDate: string; reason?: string }) {
    return this.prisma.employeeLeave.create({ data: { ...body, startDate: new Date(body.startDate), endDate: new Date(body.endDate) } });
  }
}
