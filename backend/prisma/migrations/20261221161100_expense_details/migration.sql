ALTER TABLE "Expense"
ADD COLUMN "title" TEXT,
ADD COLUMN "paymentMethod" "PaymentMode",
ADD COLUMN "paidTo" TEXT,
ADD COLUMN "receiptUrl" TEXT;
