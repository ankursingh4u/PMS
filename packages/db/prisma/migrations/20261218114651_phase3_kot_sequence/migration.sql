/*
  Warnings:

  - Added the required column `outlet_id` to the `kot` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "kot" ADD COLUMN     "outlet_id" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "kot_sequence" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "outlet_id" TEXT NOT NULL,
    "last_seq" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "kot_sequence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kot_sequence_hotel_id_outlet_id_key" ON "kot_sequence"("hotel_id", "outlet_id");

-- CreateIndex
CREATE INDEX "kot_hotel_id_outlet_id_idx" ON "kot"("hotel_id", "outlet_id");

-- AddForeignKey
ALTER TABLE "kot_sequence" ADD CONSTRAINT "kot_sequence_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
