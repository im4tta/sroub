import { getSettings } from "@/lib/settings";
import SettingsForm from "@/components/SettingsForm";
import { Settings2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings();

  return (
    <div className="flex flex-col gap-8 animate-fade-up">
      <header>
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-accent mb-2">Configuration</p>
        <h1 className="page-title">Settings</h1>
        <p className="page-sub">
          Global defaults. Individual sources can override the filename template.
        </p>
      </header>
      <SettingsForm settings={settings} />
    </div>
  );
}