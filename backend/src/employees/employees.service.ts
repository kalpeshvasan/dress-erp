import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto } from './employees.dto';
@Injectable()
export class EmployeesService {
  constructor(private prisma: PrismaService) {}
  findAll() { return this.prisma.employee.findMany({ orderBy: { createdAt: 'desc' } }); }
  create(dto: CreateEmployeeDto) { return this.prisma.employee.create({ data: dto as any }); }
}
