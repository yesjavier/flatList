import { getFlatContext } from "@/lib/flat";
import { SettingsScreen } from "@/components/settings/SettingsScreen";

export default async function SettingsPage() {
  const context = await getFlatContext();
  if (!context) return null;
  return <SettingsScreen />;
}
