import { Button, SettingsRow, SettingsSection } from "@pilot/ui";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { m } from "@/paraglide/messages";
import type { SettingsPageProps } from "./navigation";

export default function Account({ account, openDetail }: SettingsPageProps) {
  return (
    <>
      <SettingsSection aria-label={m["settings.profile"]()}>
        <SettingsRow title={m["settings.name"]()}>
          {account?.name ?? "Henri"}
        </SettingsRow>
        <SettingsRow title={m["settings.email"]()}>
          {account?.email ?? "henri@example.com"}
        </SettingsRow>
      </SettingsSection>
      {account?.mfaAccount && (
        <SettingsSection aria-label={m["settings.security"]()}>
          <Link
            className="flex items-center justify-between gap-3 py-3 hover:underline"
            search={{ account: account.mfaAccount }}
            to="/auth/mfa/setup"
          >
            {m["mfa.title"]()}
            <ChevronRight aria-hidden />
          </Link>
        </SettingsSection>
      )}
      {!account && (
        <SettingsRow
          description={m["settings.devices"]()}
          title={m["settings.security"]()}
        >
          <Button
            data-detail="security"
            onClick={() => openDetail("security")}
            variant="outline"
          >
            {m["settings.open"]()}
            <ChevronRight aria-hidden />
          </Button>
        </SettingsRow>
      )}
    </>
  );
}
