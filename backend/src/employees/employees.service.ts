import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto, UpdateEmployeeDto } from './employees.dto';

@Injectable()
export class EmployeesService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.employee.findMany({ orderBy: { createdAt: 'desc' } });
  }

  create(dto: CreateEmployeeDto) {
    const { joiningDate, ...employee } = dto;
    return this.prisma.employee.create({
      data: {
        ...employee,
        employeeCode: `EMP-${randomUUID()}`,
        ...(joiningDate !== undefined
          ? { joiningDate: joiningDate ? new Date(joiningDate) : null }
          : {}),
      },
    });
  }

  update(id: string, dto: UpdateEmployeeDto) {
    const { joiningDate, ...employee } = dto;
    return this.prisma.employee.update({
      where: { id },
      data: {
        ...employee,
        ...(joiningDate !== undefined
          ? { joiningDate: joiningDate ? new Date(joiningDate) : null }
          : {}),
      },
    });
  }

  async remove(id: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      select: {
        id: true,
        _count: { select: { leaves: true, salaries: true } },
      },
    });
    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    if (employee._count.leaves || employee._count.salaries) {
      throw new ConflictException(
        'Employee has salary or leave history and cannot be deleted. Set the employee status to inactive instead.',
      );
    }

    return this.prisma.employee.delete({ where: { id } });
  }
}
