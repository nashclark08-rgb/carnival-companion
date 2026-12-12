import { redirect } from "next/navigation";
import { getViewer, isMasquerading } from "@/lib/viewer";
import { AdminShell } from "@/components/AdminShell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const v = await getViewer();
  if (!v.isAdmin) redirect("/");
  if (isMasquerading(v)) redirect("/home");
  return <AdminShell club={v.club}>{children}</AdminShell>;
}
