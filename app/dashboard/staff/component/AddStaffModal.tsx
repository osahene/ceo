"use client";

import { useMemo } from "react";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";
import StaffFormModal, { staffToForm } from "./StaffFormModal";
import { createStaff } from "@/app/lib/store/slices/staffSlice";
import type { AppDispatch } from "@/app/lib/store/store";
import { apiErrorMessage } from "@/app/lib/errors";
import { isQueuedOfflineError } from "@/app/utils/axiosInstance";

export default function AddStaffModal({
  isOpen,
  onClose,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const dispatch = useDispatch<AppDispatch>();
  // New blank form each time the modal opens.
  const initial = useMemo(() => staffToForm(null), [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <StaffFormModal
      open={isOpen}
      title="Add staff member"
      description="An employee ID is generated automatically."
      initial={initial}
      submitLabel="Add staff member"
      onClose={onClose}
      onSubmit={async (v) => {
        try {
          await dispatch(createStaff({ ...v, salary: parseFloat(v.salary) || 0 })).unwrap();
          toast.success(`${v.name} added to the team`);
          onSuccess();
        } catch (err) {
          if (isQueuedOfflineError(err)) {
            onClose();
            return;
          }
          return apiErrorMessage(err, "The staff member couldn't be added.");
        }
      }}
    />
  );
}
