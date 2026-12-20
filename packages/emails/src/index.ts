import type { ComponentType } from "react";
import { createElement } from "react";
import { render, toPlainText } from "react-email";
import ResetPassword from "./emails/reset-password";
import VerifyEmail from "./emails/verify-email";
import type { EmailProps } from "./layout";

export { default as ResetPassword } from "./emails/reset-password";
export { default as VerifyEmail } from "./emails/verify-email";
export type { EmailProps } from "./layout";

async function renderMessage(
  template: ComponentType<EmailProps>,
  props: EmailProps,
  subject: string
) {
  const html = await render(createElement(template, props));
  return { subject, html, text: toPlainText(html) };
}

export const renderVerification = (props: EmailProps) =>
  renderMessage(VerifyEmail, props, "papersearch · Verify your email address");
export const renderPasswordReset = (props: EmailProps) =>
  renderMessage(ResetPassword, props, "papersearch · Reset password");
