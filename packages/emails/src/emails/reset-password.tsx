import type { EmailProps } from "../layout";
import { AccountEmail } from "../layout";

export default function ResetPassword({ url }: EmailProps) {
  return (
    <AccountEmail
      action="Reset password"
      description="Choose a new password for your papersearch account."
      footer="If you didn’t request a password reset, you can ignore this email."
      title="Reset your password"
      url={url}
    />
  );
}
ResetPassword.PreviewProps = {
  url: "https://example.org/reset-password?token=preview",
} satisfies EmailProps;
