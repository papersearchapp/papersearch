import { QRCodeSVG } from "qrcode.react";
import { m } from "@/paraglide/messages";

export function ScanCode({ uri }: { uri: string }) {
  return (
    <>
      <p className="text-sub leading-relaxed">{m["mfa.scan"]()}</p>
      <QRCodeSVG
        className="mx-auto my-5 block size-54 max-w-full rounded-xl"
        marginSize={4}
        size={216}
        title={m["mfa.scanTitle"]()}
        value={uri}
      />
      <code className="mx-auto block max-w-80 text-sm leading-6 break-all select-all">
        {new URL(uri).searchParams.get("secret")}
      </code>
    </>
  );
}
