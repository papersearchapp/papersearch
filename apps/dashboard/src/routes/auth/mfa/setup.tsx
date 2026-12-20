import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { isMfaOptional } from "@/lib/auth/mfa/check";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/mfa/setup")({
  loader: ({ abortController }) =>
    isMfaOptional({ signal: abortController.signal }),
  component: Setup,
});

// Public demo data only. No account is enrolled.
const demoKey = "JBSWY3DPEHPK3PXP";
function Setup() {
  const optional = Route.useLoaderData();
  const router = useRouter();

  function goBack() {
    if (router.history.canGoBack()) {
      router.history.back();
      return;
    }
    return router.navigate({
      to: "/auth/login",
      search: { failed: undefined },
      replace: true,
    });
  }

  return (
    <>
      <h1 className="auth-title">{m["mfa.setup"]()}</h1>
      <p className="text-sub">{m["mfa.scan"]()}</p>
      <QRCodeSVG
        className="mx-auto my-5 size-46 rounded-xl"
        marginSize={4}
        title={m["mfa.setup"]()}
        value={`otpauth://totp/Papersearch:Demo?secret=${demoKey}&issuer=Papersearch`}
      />
      <code className="bg-ink/6 rounded-lg px-3 py-2 tracking-widest select-all">
        {demoKey}
      </code>
      <Link
        className="bg-ink text-surface mt-8 flex h-14 items-center justify-center rounded-full text-[16px] font-medium transition-opacity hover:opacity-85"
        to="/auth/mfa/verify"
      >
        {m["mfa.next"]()}
      </Link>
      {optional && (
        <button
          className="text-sub hover:text-ink mt-3 inline-flex items-center gap-2"
          onClick={goBack}
          type="button"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          {m["mfa.goBack"]()}
        </button>
      )}
    </>
  );
}
