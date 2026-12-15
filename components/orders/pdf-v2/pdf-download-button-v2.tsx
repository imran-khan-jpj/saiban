"use client";

import * as React from "react";
import { pdf } from "@react-pdf/renderer";
import { toast } from "sonner";
import type { Order } from "@/app/api/orders/use-get-all";
import { Button } from "@/components/ui/button";
import { IconDownload } from "@tabler/icons-react";
import { OrderPDFV2 } from "./order-pdf-v2";
import { registerPdfHyphenation } from "./hyphenation";

interface PdfDownloadButtonV2Props {
  order: Order;
  customNote: string;
  fileName: string;
  size?: "default" | "lg" | "sm" | "icon";
}

// Guarantees long batch numbers / tokens wrap inside their table cell.
registerPdfHyphenation();

/**
 * Download button for the redesigned (v2) invoice. Generates the PDF on demand
 * when clicked rather than eagerly on page mount, preventing render-time
 * crashes and memory spikes on older browsers (e.g. Chrome on Windows 7).
 */
export default function PdfDownloadButtonV2({
  order,
  customNote,
  fileName,
  size,
}: PdfDownloadButtonV2Props) {
  const [isGenerating, setIsGenerating] = React.useState(false);

  const handleDownload = React.useCallback(async () => {
    if (isGenerating) return;
    setIsGenerating(true);

    try {
      const blob = await pdf(
        <OrderPDFV2
          order={order}
          customNote={customNote}
          parentCompanyLogo="/logos/roots-logo.jpeg"
          companyLogo="/logos/saiban-logo.jpeg"
        />,
      ).toBlob();

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 10_000);
    } catch (err) {
      console.error("Failed to generate invoice PDF:", err);
      toast.error(
        "Could not generate PDF. Use Print Preview to print or save as PDF.",
      );
    } finally {
      setIsGenerating(false);
    }
  }, [order, customNote, fileName, isGenerating]);

  return (
    <Button
      type="button"
      onClick={handleDownload}
      disabled={isGenerating}
      size={size}
    >
      <IconDownload className="h-4 w-4 mr-2" />
      {isGenerating ? "Generating…" : "Download Invoice PDF"}
    </Button>
  );
}
