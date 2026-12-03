"use client";

import { useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import StaffFormModal, { staffToForm } from "./StaffFormModal";
import { updateStaff } from "@/app/lib/store/slices/staffSlice";
import type { AppDispatch, RootState } from "@/app/lib/store/store";
import { apiErrorMessage } from "@/app/lib/errors";
import { isQueuedOfflineError } from "@/app/utils/axiosInstance";

export default function EditStaffModal({
  isOpen,
  onClose,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const staff = useSelector((s: RootState) => s.staff.selectedStaff);
  const initial = useMemo(() => staffToForm(staff), [staff]);

  if (!staff) return null;

  return (
    <StaffFormModal
      open={isOpen}
      title={`Edit ${staff.name}`}
      description={`Employee ID ${staff.employee_id}`}
      initial={initial}
      submitLabel="Save changes"
      onClose={onClose}
      onSubmit={async (v) => {
        try {
          await dispatch(
            updateStaff({ id: staff.id, data: { ...v, employee_id: staff.employee_id, salary: parseFloat(v.salary) || 0 } })
          ).unwrap();
          toast.success("Staff details updated");
          onSuccess?.();
          onClose();
        } catch (err) {
          if (isQueuedOfflineError(err)) {
            onClose();
            return;
          }
          return apiErrorMessage(err, "Changes couldn't be saved.");
        }
      }}
    />
  );
}
