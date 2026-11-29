import { redirect } from "next/navigation";
import { currentAdmin } from "../../lib/auth";
import AdminPanel from "../../components/AdminPanel";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sala de Comando", robots: { index: false, follow: false } };

export default async function AdminPage() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  return <AdminPanel username={admin.username} mustChange={admin.mustChange} />;
}
