import { HomeDashboard } from "@/components/dashboard/HomeDashboard";
import { homePreview } from "@/lib/api/homePreview";

export const revalidate = 60;

export default async function DashboardPage() {
  const snapshot = await homePreview();
  return <HomeDashboard {...snapshot} />;
}
