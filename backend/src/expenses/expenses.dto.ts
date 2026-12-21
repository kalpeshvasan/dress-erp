import { IsOptional } from 'class-validator';
export class CreateExpenseDto {
  category!: any;
  description!: any;
  amount!: any;
  expenseDate!: any;
}
