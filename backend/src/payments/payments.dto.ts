import { IsOptional } from 'class-validator';
export class CreatePaymentDto {
  orderId!: any;
  amount!: any;
  mode!: any;
  paidAt!: any;
  reference!: any;
  note!: any;
}
