import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { Dashboard } from "../dashboard";

const initial = createServerFn({ method: "GET" }).handler(async () => {
  const { bootstrap } = await import("@papersearch/core");
  const result = await bootstrap(new Headers(getRequestHeaders()));
  return {
    initial: result.ok ? result.value : null,
    recovery: Boolean(process.env.SMTP_URL),
  };
});
export const Route = createFileRoute("/")({
  ssr: false,
  loader: () => initial(),
  component: Index,
});
function Index() {
  return <Dashboard {...Route.useLoaderData()} />;
}
