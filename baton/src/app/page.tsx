import { redirect } from "next/navigation";
import { getViewer, isMasquerading } from "@/lib/viewer";

/** Sends each user to the right place for their role and approval status. */
export default async function Root() {
  const v = await getViewer();
  if (isMasquerading(v)) redirect("/home");
  if (v.isAdmin) redirect("/admin");
  if (v.state.role === "parent" || v.state.role === "athlete") {
    redirect(v.state.approval === "approved" ? "/home" : "/pending");
  }
  redirect("/welcome");
}
