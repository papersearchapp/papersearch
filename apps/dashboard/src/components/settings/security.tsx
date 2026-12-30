import { Monitor } from "lucide-react";
import { m } from "@/paraglide/messages";
import { SettingsEmpty } from "./states";

export default function Placeholder() {
  return (
    <SettingsEmpty
      description={m["settings.sessionsHint"]()}
      icon={<Monitor aria-hidden />}
      title={m["settings.noSessions"]()}
    />
  );
}
