import type { Metadata } from "next";
import { LegalDocumentView } from "@/features/legal/legal-document";

export const metadata: Metadata = { title: "Refund Policy · Aladdin" };
export const dynamic = "force-dynamic";

export default function RefundPage() {
  return <LegalDocumentView documentKey="refund" />;
}
