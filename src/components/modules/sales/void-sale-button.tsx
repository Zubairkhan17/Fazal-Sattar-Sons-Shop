"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban } from "lucide-react";
import { toast } from "sonner";
import { voidSaleAction } from "@/actions/sales";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

export function VoidSaleButton({
  saleId,
  invoiceNumber,
  disabled = false,
}: {
  saleId: string;
  invoiceNumber: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async (reason: string) => {
    setSubmitting(true);
    try {
      const res = await voidSaleAction(saleId, reason);
      if (!res.success) {
        toast.error(res.error ?? "Failed to void invoice.");
        return;
      }
      toast.success(`Invoice ${invoiceNumber} voided and stock restored.`);
      setOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="text-red-700 border-red-200 hover:bg-red-50"
      >
        <Ban className="h-4 w-4" />
        Void Invoice
      </Button>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Void Invoice ${invoiceNumber}?`}
        description="This preserves the original invoice as voided, restores sold bags back to Marka inventory, and reverses this invoice's customer balance and initial payment."
        confirmLabel="Void Invoice"
        requireReason
        reasonPlaceholder="e.g. Wrong Marka entered / Order cancelled"
        isSubmitting={submitting}
        onConfirm={handleConfirm}
      />
    </>
  );
}
