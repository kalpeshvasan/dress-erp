UPDATE "EmployeeLeave"
SET "totalDays" = GREATEST(1, ("endDate"::date - "startDate"::date) + 1);
