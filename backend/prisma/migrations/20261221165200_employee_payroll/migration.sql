CREATE TYPE "EmployeeStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "SalaryStatus" AS ENUM ('PENDING', 'PAID');

ALTER TABLE "Employee"
ADD COLUMN "address" TEXT,
ADD COLUMN "joiningDate" TIMESTAMP(3),
ADD COLUMN "status" "EmployeeStatus" NOT NULL DEFAULT 'ACTIVE';

ALTER TABLE "EmployeeLeave"
ADD COLUMN "leaveType" TEXT NOT NULL DEFAULT 'OTHER',
ADD COLUMN "totalDays" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE "EmployeeSalary" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "basicSalary" DECIMAL(12,2) NOT NULL,
    "bonus" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "advanceSalary" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "deductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "netSalary" DECIMAL(12,2) NOT NULL,
    "paymentDate" TIMESTAMP(3) NOT NULL,
    "status" "SalaryStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeSalary_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmployeeSalary_employeeId_paymentDate_idx"
ON "EmployeeSalary"("employeeId", "paymentDate");

ALTER TABLE "EmployeeSalary"
ADD CONSTRAINT "EmployeeSalary_employeeId_fkey"
FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
