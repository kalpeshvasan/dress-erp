ALTER TYPE "PaymentMode" ADD VALUE 'CHEQUE';
CREATE TYPE "PaymentDirection" AS ENUM ('RECEIVED', 'GIVEN');

ALTER TABLE "Order"
ADD COLUMN "dueDate" TIMESTAMP(3);

CREATE TABLE "Payable" (
    "id" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Payable_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Payment"
ADD COLUMN "payableId" TEXT,
ADD COLUMN "direction" "PaymentDirection" NOT NULL DEFAULT 'RECEIVED',
ADD COLUMN "partyName" TEXT;

ALTER TABLE "Payment"
ADD CONSTRAINT "Payment_payableId_fkey"
FOREIGN KEY ("payableId") REFERENCES "Payable"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
