import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export enum SalaryPaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
}

export class CreateEmployeeSalaryDto {
  @IsString()
  @IsNotEmpty()
  employeeId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  basicSalary!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  bonus?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  advanceSalary?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  deductions?: number;

  @IsDateString()
  paymentDate!: string;

  @IsOptional()
  @IsEnum(SalaryPaymentStatus)
  status?: SalaryPaymentStatus;
}

export class UpdateSalaryStatusDto {
  @IsEnum(SalaryPaymentStatus)
  status!: SalaryPaymentStatus;
}
