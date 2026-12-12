import { ActionForm } from "@/components/ActionForm";
import { decideFamily } from "@/app/actions/admin";
import type { ApprovalStatus } from "@/lib/types";

export function FamilyApprovalButtons({ familyId, status }: { familyId: string; status: ApprovalStatus | null }) {
  return (
    <div className="flex gap-2">
      {status !== "approved" && (
        <ActionForm action={decideFamily}>
          <input type="hidden" name="family_id" value={familyId} />
          <input type="hidden" name="status" value="approved" />
          <button className="btn-primary min-h-11 px-3">Approve</button>
        </ActionForm>
      )}
      {status !== "rejected" && (
        <ActionForm action={decideFamily} confirm={status === "approved" ? "Remove this family's access for the season?" : undefined}>
          <input type="hidden" name="family_id" value={familyId} />
          <input type="hidden" name="status" value="rejected" />
          <button className="btn-danger min-h-11 px-3">{status === "approved" ? "Revoke" : "Reject"}</button>
        </ActionForm>
      )}
    </div>
  );
}
