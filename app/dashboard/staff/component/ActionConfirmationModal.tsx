"use client";

import { useState } from "react";
import { CircleCheck, CirclePause, Trash2, UserX } from "lucide-react";
import Modal from "@/app/components/ui/Modal";

type Action = "suspend" | "terminate" | "delete" | "reactivate";

const CONFIG: Record<Action, { title: string; body: string; confirm: string; icon: typeof UserX; danger: boolean; reason?: boolean }> = {
  suspend: {
    title: "Suspend staff member?",
    body: "They will be marked as suspended and can be reactivated at any time.",
    confirm: "Suspend",
    icon: CirclePause,
    danger: false,
  },
  terminate: {
    title: "Terminate employment?",
    body: "Their employment ends today. Their history and payroll records are kept.",
    confirm: "Terminate",
    icon: UserX,
    danger: true,
    reason: true,
  },
  delete: {
    title: "Delete staff record?",
    body: "The record is removed permanently. Prefer terminating so payroll history is kept.",
    confirm: "Delete permanently",
    icon: Trash2,
    danger: true,
  },
  reactivate: {
    title: "Reactivate staff member?",
    body: "They will return to active status immediately.",
    confirm: "Reactivate",
    icon: CircleCheck,
    danger: false,
  },
};

export default function ActionConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  actionType,
  reason,
  onReasonChange,
  staffName,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  actionType: Action;
  reason: string;
  onReasonChange: (reason: string) => void;
  staffName?: string;
}) {
  const [busy, setBusy] = useState(false);
  const c = CONFIG[actionType];
  const Icon = c.icon;
  const canConfirm = !c.reason || reason.trim().length > 2;

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="sm"
      dismissible={!busy}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${c.danger ? "btn-danger" : "btn-primary"}`}
            disabled={busy || !canConfirm}
            onClick={async () => {
              setBusy(true);
              await onConfirm();
              setBusy(false);
            }}
          >
            {busy ? "Working…" : c.confirm}
          </button>
        </>
      }
    >
      <div className="flex gap-4">
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
            c.danger
              ? "bg-danger-soft text-danger-text"
              : actionType === "reactivate"
                ? "bg-success-soft text-success-text"
                : "bg-warning-soft text-warning-text"
          }`}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-foreground">{c.title}</h3>
          <p className="mt-1 text-sm text-muted">
            {staffName && <span className="font-medium text-foreground">{staffName}. </span>}
            {c.body}
          </p>
          {c.reason && (
            <div className="mt-4">
              <label htmlFor="action-reason" className="label">
                Reason <span className="text-danger">*</span>
              </label>
              <textarea
                id="action-reason"
                rows={3}
                className="input"
                value={reason}
                onChange={(e) => onReasonChange(e.target.value)}
                placeholder="Recorded on the staff file"
              />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
