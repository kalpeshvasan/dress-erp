ALTER TABLE "Order"
ADD COLUMN "deliveryAddress" TEXT,
ADD COLUMN "referenceImages" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
