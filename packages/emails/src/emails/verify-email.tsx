import type { EmailProps } from "../layout";
import { AccountEmail } from "../layout";

export default function VerifyEmail({ url }: EmailProps) {
  return (
    <AccountEmail
      action="Verify email address"
      description="Confirm this address to finish creating your papersearch account."
      footer="If you didn’t create this account, you can ignore this email."
      title="Verify your email address"
      url={url}
    />
  );
}
VerifyEmail.PreviewProps = {
  url: "https://example.org/auth/verify/success?token=preview",
} satisfies EmailProps;
