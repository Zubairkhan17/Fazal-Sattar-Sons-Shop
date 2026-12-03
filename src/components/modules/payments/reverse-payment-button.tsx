"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { reverseCustomerPaymentAction } from "@/actions/payments";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

export function ReversePaymentButton({
  paymentId,
  receiptNumber,
}: {
  paymentId: string;
  receiptNumber: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async (reason: string) => {
    setSubmitting(true);
    try {
      const res = await reverseCustomerPaymentAction(paymentId, reason);
      if (!res.success) {
        toast.error(res.error ?? "Failed to reverse payment.");
        return;
      }
      toast.success(`Payment ${receiptNumber} reversed.`);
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
        onClick={() => setOpen(true)}
        className="text-red-700 border-red-200 hover:bg-red-50"
      >
        <RotateCcw className="h-4 w-4" />
        Reverse Payment
      </Button>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Reverse Receipt ${receiptNumber}?`}
        description="This preserves the original payment record as reversed and restores the amount back to the customer's outstanding balance."
        confirmLabel="Reverse Payment"
        requireReason
        reasonPlaceholder="e.g. Bounced cheque / Duplicate entry"
        isSubmitting={submitting}
        onConfirm={handleConfirm}
      />
    </>
  );
}
