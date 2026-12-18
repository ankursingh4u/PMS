-- CreateTable
CREATE TABLE "bill_sequence" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "outlet_id" TEXT NOT NULL,
    "last_seq" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "bill_sequence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bill_sequence_hotel_id_outlet_id_key" ON "bill_sequence"("hotel_id", "outlet_id");

-- AddForeignKey
ALTER TABLE "bill_sequence" ADD CONSTRAINT "bill_sequence_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
