-- CreateEnum
CREATE TYPE "guest_id_type" AS ENUM ('aadhaar', 'passport', 'voter_id', 'driving_license', 'other');

-- CreateEnum
CREATE TYPE "reservation_status" AS ENUM ('enquiry', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show');

-- CreateEnum
CREATE TYPE "folio_status" AS ENUM ('open', 'closed');

-- CreateEnum
CREATE TYPE "folio_line_type" AS ENUM ('charge', 'discount', 'reversal');

-- CreateEnum
CREATE TYPE "payment_method" AS ENUM ('cash', 'card', 'upi', 'other');

-- CreateEnum
CREATE TYPE "sequence_kind" AS ENUM ('invoice', 'credit_note');

-- AlterTable
ALTER TABLE "hotel" ADD COLUMN     "gstin" TEXT,
ADD COLUMN     "invoice_prefix" TEXT,
ADD COLUMN     "state_code" TEXT;

-- CreateTable
CREATE TABLE "guest" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "id_type" "guest_id_type",
    "id_number" TEXT,
    "id_expiry" DATE,
    "nationality" TEXT,
    "address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservation" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "guest_id" TEXT NOT NULL,
    "room_type_id" TEXT NOT NULL,
    "room_id" TEXT,
    "check_in" DATE NOT NULL,
    "check_out" DATE NOT NULL,
    "status" "reservation_status" NOT NULL DEFAULT 'enquiry',
    "adults" INTEGER NOT NULL DEFAULT 1,
    "children" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservation_night" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "reservation_id" TEXT NOT NULL,
    "room_type_id" TEXT NOT NULL,
    "stay_date" DATE NOT NULL,
    "rate_paise" INTEGER NOT NULL,
    "tax_rate_percent_snapshot" DECIMAL(5,2),
    "posted_folio_line_id" TEXT,

    CONSTRAINT "reservation_night_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stay_occupant" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "reservation_id" TEXT NOT NULL,
    "guest_id" TEXT,
    "name" TEXT NOT NULL,
    "id_type" "guest_id_type",
    "id_number" TEXT,
    "id_expiry" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stay_occupant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "folio" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "reservation_id" TEXT,
    "guest_id" TEXT NOT NULL,
    "status" "folio_status" NOT NULL DEFAULT 'open',
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "folio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "folio_line" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "folio_id" TEXT NOT NULL,
    "line_type" "folio_line_type" NOT NULL,
    "charge_category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "taxable_amount" INTEGER NOT NULL,
    "tax_rate_percent" DECIMAL(5,2),
    "cgst_amount" INTEGER NOT NULL DEFAULT 0,
    "sgst_amount" INTEGER NOT NULL DEFAULT 0,
    "igst_amount" INTEGER NOT NULL DEFAULT 0,
    "gross_amount" INTEGER NOT NULL,
    "reason_code_id" TEXT,
    "reason_note" TEXT,
    "reversal_of_id" TEXT,
    "posted_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "folio_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "folio_id" TEXT NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "method" "payment_method" NOT NULL,
    "reference" TEXT,
    "recorded_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refund" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "folio_id" TEXT NOT NULL,
    "payment_id" TEXT,
    "amount_paise" INTEGER NOT NULL,
    "reason_code_id" TEXT NOT NULL,
    "reason_note" TEXT,
    "recorded_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_sequence" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "kind" "sequence_kind" NOT NULL,
    "financial_year" TEXT NOT NULL,
    "last_seq" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "invoice_sequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "folio_id" TEXT NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "financial_year" TEXT NOT NULL,
    "sequence_no" INTEGER NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "guest_name" TEXT NOT NULL,
    "guest_gstin" TEXT,
    "place_of_supply" TEXT NOT NULL,
    "taxable_amount" INTEGER NOT NULL,
    "cgst_amount" INTEGER NOT NULL,
    "sgst_amount" INTEGER NOT NULL,
    "igst_amount" INTEGER NOT NULL,
    "total_amount" INTEGER NOT NULL,
    "created_by_user_id" TEXT,

    CONSTRAINT "invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_note" (
    "id" TEXT NOT NULL,
    "hotel_id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "folio_line_id" TEXT,
    "credit_note_number" TEXT NOT NULL,
    "financial_year" TEXT NOT NULL,
    "sequence_no" INTEGER NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason_code_id" TEXT NOT NULL,
    "reason_note" TEXT,
    "taxable_amount" INTEGER NOT NULL,
    "cgst_amount" INTEGER NOT NULL,
    "sgst_amount" INTEGER NOT NULL,
    "igst_amount" INTEGER NOT NULL,
    "total_amount" INTEGER NOT NULL,
    "created_by_user_id" TEXT,

    CONSTRAINT "credit_note_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "guest_hotel_id_idx" ON "guest"("hotel_id");

-- CreateIndex
CREATE INDEX "reservation_hotel_id_room_id_check_in_check_out_idx" ON "reservation"("hotel_id", "room_id", "check_in", "check_out");

-- CreateIndex
CREATE UNIQUE INDEX "reservation_night_posted_folio_line_id_key" ON "reservation_night"("posted_folio_line_id");

-- CreateIndex
CREATE UNIQUE INDEX "reservation_night_reservation_id_stay_date_key" ON "reservation_night"("reservation_id", "stay_date");

-- CreateIndex
CREATE UNIQUE INDEX "folio_reservation_id_key" ON "folio"("reservation_id");

-- CreateIndex
CREATE UNIQUE INDEX "folio_line_reversal_of_id_key" ON "folio_line"("reversal_of_id");

-- CreateIndex
CREATE INDEX "folio_line_hotel_id_folio_id_idx" ON "folio_line"("hotel_id", "folio_id");

-- CreateIndex
CREATE INDEX "payment_hotel_id_folio_id_idx" ON "payment"("hotel_id", "folio_id");

-- CreateIndex
CREATE INDEX "refund_hotel_id_folio_id_idx" ON "refund"("hotel_id", "folio_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_sequence_hotel_id_kind_financial_year_key" ON "invoice_sequence"("hotel_id", "kind", "financial_year");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_hotel_id_invoice_number_key" ON "invoice"("hotel_id", "invoice_number");

-- CreateIndex
CREATE UNIQUE INDEX "credit_note_hotel_id_credit_note_number_key" ON "credit_note"("hotel_id", "credit_note_number");

-- AddForeignKey
ALTER TABLE "guest" ADD CONSTRAINT "guest_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_room_type_id_fkey" FOREIGN KEY ("room_type_id") REFERENCES "room_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_night" ADD CONSTRAINT "reservation_night_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_night" ADD CONSTRAINT "reservation_night_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_night" ADD CONSTRAINT "reservation_night_room_type_id_fkey" FOREIGN KEY ("room_type_id") REFERENCES "room_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_night" ADD CONSTRAINT "reservation_night_posted_folio_line_id_fkey" FOREIGN KEY ("posted_folio_line_id") REFERENCES "folio_line"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stay_occupant" ADD CONSTRAINT "stay_occupant_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stay_occupant" ADD CONSTRAINT "stay_occupant_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stay_occupant" ADD CONSTRAINT "stay_occupant_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folio" ADD CONSTRAINT "folio_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folio" ADD CONSTRAINT "folio_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folio" ADD CONSTRAINT "folio_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folio_line" ADD CONSTRAINT "folio_line_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folio_line" ADD CONSTRAINT "folio_line_folio_id_fkey" FOREIGN KEY ("folio_id") REFERENCES "folio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folio_line" ADD CONSTRAINT "folio_line_reason_code_id_fkey" FOREIGN KEY ("reason_code_id") REFERENCES "reason_code"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folio_line" ADD CONSTRAINT "folio_line_reversal_of_id_fkey" FOREIGN KEY ("reversal_of_id") REFERENCES "folio_line"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folio_line" ADD CONSTRAINT "folio_line_posted_by_user_id_fkey" FOREIGN KEY ("posted_by_user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_folio_id_fkey" FOREIGN KEY ("folio_id") REFERENCES "folio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by_user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_folio_id_fkey" FOREIGN KEY ("folio_id") REFERENCES "folio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_reason_code_id_fkey" FOREIGN KEY ("reason_code_id") REFERENCES "reason_code"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by_user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_sequence" ADD CONSTRAINT "invoice_sequence_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_folio_id_fkey" FOREIGN KEY ("folio_id") REFERENCES "folio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_note" ADD CONSTRAINT "credit_note_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_note" ADD CONSTRAINT "credit_note_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_note" ADD CONSTRAINT "credit_note_folio_line_id_fkey" FOREIGN KEY ("folio_line_id") REFERENCES "folio_line"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_note" ADD CONSTRAINT "credit_note_reason_code_id_fkey" FOREIGN KEY ("reason_code_id") REFERENCES "reason_code"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_note" ADD CONSTRAINT "credit_note_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
