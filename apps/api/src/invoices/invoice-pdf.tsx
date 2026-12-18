import { Document, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";

/**
 * The standard PDF base-14 fonts (Helvetica etc.) only support WinAnsi/Latin-1
 * encoding, which has no glyph for ₹ (Unicode U+20B9, added in 2010 — long
 * after those encodings were fixed). It silently renders as a substitute
 * glyph instead of throwing, so this is worth a dedicated formatter rather
 * than reusing packages/shared's formatPaise (which is correct for web
 * display, where the browser's own font handles ₹ fine).
 */
function formatPaiseForPdf(paise: number): string {
  const rupees = paise / 100;
  return `Rs. ${rupees.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
}

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 10, fontFamily: "Helvetica" },
  header: { marginBottom: 16 },
  hotelName: { fontSize: 16, fontWeight: 700 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  section: { marginBottom: 12 },
  label: { color: "#555" },
  table: { marginTop: 8 },
  tableHeader: {
    flexDirection: "row",
    borderBottom: "1pt solid #333",
    paddingBottom: 4,
    marginBottom: 4,
    fontWeight: 700,
  },
  tableRow: { flexDirection: "row", paddingVertical: 2 },
  colDesc: { flex: 3 },
  colAmt: { flex: 1, textAlign: "right" },
  totals: { marginTop: 12, alignItems: "flex-end" },
  totalsRow: { flexDirection: "row", width: 220, justifyContent: "space-between", paddingVertical: 2 },
  grandTotal: { fontWeight: 700, borderTop: "1pt solid #333", paddingTop: 4 },
});

export interface InvoicePdfLine {
  description: string;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  grossAmount: number;
}

export interface InvoicePdfData {
  hotelName: string;
  hotelGstin: string;
  invoiceNumber: string;
  issuedAt: Date;
  placeOfSupply: string;
  guestName: string;
  lines: InvoicePdfLine[];
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
}

function InvoiceDocument({ data }: { data: InvoicePdfData }) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.hotelName}>{data.hotelName}</Text>
          <Text>GSTIN: {data.hotelGstin}</Text>
          <Text>Place of supply: {data.placeOfSupply}</Text>
        </View>

        <View style={[styles.section, styles.row]}>
          <View>
            <Text style={styles.label}>Invoice number</Text>
            <Text>{data.invoiceNumber}</Text>
          </View>
          <View>
            <Text style={styles.label}>Date</Text>
            <Text>{data.issuedAt.toISOString().slice(0, 10)}</Text>
          </View>
          <View>
            <Text style={styles.label}>Billed to</Text>
            <Text>{data.guestName}</Text>
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.colDesc}>Description</Text>
            <Text style={styles.colAmt}>Taxable</Text>
            <Text style={styles.colAmt}>CGST</Text>
            <Text style={styles.colAmt}>SGST</Text>
            <Text style={styles.colAmt}>Total</Text>
          </View>
          {data.lines.map((line, i) => (
            <View style={styles.tableRow} key={i}>
              <Text style={styles.colDesc}>{line.description}</Text>
              <Text style={styles.colAmt}>{formatPaiseForPdf(line.taxableAmount)}</Text>
              <Text style={styles.colAmt}>{formatPaiseForPdf(line.cgstAmount)}</Text>
              <Text style={styles.colAmt}>{formatPaiseForPdf(line.sgstAmount)}</Text>
              <Text style={styles.colAmt}>{formatPaiseForPdf(line.grossAmount)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totals}>
          <View style={styles.totalsRow}>
            <Text>Taxable amount</Text>
            <Text>{formatPaiseForPdf(data.taxableAmount)}</Text>
          </View>
          <View style={styles.totalsRow}>
            <Text>CGST</Text>
            <Text>{formatPaiseForPdf(data.cgstAmount)}</Text>
          </View>
          <View style={styles.totalsRow}>
            <Text>SGST</Text>
            <Text>{formatPaiseForPdf(data.sgstAmount)}</Text>
          </View>
          {data.igstAmount !== 0 && (
            <View style={styles.totalsRow}>
              <Text>IGST</Text>
              <Text>{formatPaiseForPdf(data.igstAmount)}</Text>
            </View>
          )}
          <View style={[styles.totalsRow, styles.grandTotal]}>
            <Text>Total</Text>
            <Text>{formatPaiseForPdf(data.totalAmount)}</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export async function renderInvoicePdf(data: InvoicePdfData): Promise<Buffer> {
  return renderToBuffer(<InvoiceDocument data={data} />);
}
