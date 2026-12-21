import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { EmployeeLeavesController } from './employee-leaves.controller';
import { EmployeeSalariesController } from './employee-salaries.controller';
import { EmployeesController } from './employees.controller';
import { EmployeesService } from './employees.service';
@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET || 'dev-only-secret-change-me' })],
  controllers: [EmployeesController, EmployeeLeavesController, EmployeeSalariesController],
  providers: [EmployeesService],
})
export class EmployeesModule {}
