import { Bell } from "lucide-react";
import { m } from "@/paraglide/messages";
import { SettingsEmpty } from "./states";

export default function Placeholder() {
  return (
    <SettingsEmpty
      description={m["settings.emptyHint"]()}
      icon={<Bell aria-hidden />}
      title={m["settings.empty"]()}
    />
  );
}
