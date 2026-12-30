import { useMutation } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  useLocation,
  useRouter,
} from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { AuthInput } from "@/components/auth-input";
import {
  getAccount,
  rememberSpace,
  spaceName,
  submitSpace,
} from "@/lib/account";
import { signOut } from "@/lib/auth/logout";
import { message, unwrap } from "@/lib/result";
import { m } from "@/paraglide/messages";

declare module "@tanstack/react-router" {
  interface HistoryState {
    fromSpaceSwitcher?: boolean;
  }
}

export const Route = createFileRoute("/auth/create-space")({
  beforeLoad: ({ abortController }) =>
    getAccount({ signal: abortController.signal }),
  component: CreateSpace,
});

function CreateSpace() {
  const router = useRouter();
  const { spaces } = Route.useRouteContext();
  const [invalid, setInvalid] = useState(false);

  const fromSwitcher = useLocation({
    select: ({ state }) => state.fromSpaceSwitcher === true,
  });

  const create = useMutation({
    mutationFn: (name: string) => submitSpace({ data: name }),
    onSuccess(id) {
      rememberSpace(id);
      location.replace("/");
    },
  });

  const logout = useMutation({
    mutationFn: async () => unwrap(await signOut()),
    onSuccess: () => location.replace("/auth/login"),
  });

  const pending = create.isPending || logout.isPending;
  const error = create.error ?? logout.error;

  return (
    <main className="auth-page">
      <section className="w-full max-w-100 text-center">
        <h1 className="auth-title">{m["space.title"]()}</h1>
        <form
          className="grid gap-4 text-left"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();

            const result = spaceName.safeParse(
              new FormData(event.currentTarget).get("name")
            );

            if (!result.success) {
              setInvalid(true);
              return;
            }

            create.mutate(result.data);
          }}
        >
          <div>
            <label className="mb-2 block pl-4 font-normal" htmlFor="name">
              {m["space.name"]()}
            </label>
            <AuthInput
              aria-describedby={invalid ? "name-error" : undefined}
              aria-invalid={invalid}
              id="name"
              maxLength={80}
              name="name"
              onInput={() => {
                setInvalid(false);
                if (create.isError) {
                  create.reset();
                }
              }}
              required
            />
            {invalid && (
              <p
                className="text-error-text mt-2 pl-4"
                id="name-error"
                role="alert"
              >
                {m["space.invalid"]()}
              </p>
            )}
          </div>
          {error && (
            <p className="text-error-text text-center" role="alert">
              {message(error)}
            </p>
          )}
          <button
            className="bg-ink text-surface mt-2 h-14 rounded-full text-[16px] font-medium transition-opacity hover:opacity-85"
            disabled={pending}
            type="submit"
          >
            {create.isPending ? m["auth.pending"]() : m["space.create"]()}
          </button>
        </form>
        <div className="text-sub hover:text-ink mt-3">
          {fromSwitcher && spaces.length > 0 && (
            <button
              className="inline-flex items-center gap-2 rounded-full px-3 py-2"
              disabled={pending}
              onClick={() => router.history.back()}
              type="button"
            >
              <ArrowLeft aria-hidden="true" size={16} />
              {m["space.back"]()}
            </button>
          )}
          {!fromSwitcher && spaces.length > 0 && (
            <Link to="/">{m["common.cancel"]()}</Link>
          )}
          {spaces.length === 0 && (
            <button
              disabled={pending}
              onClick={() => logout.mutate()}
              type="button"
            >
              {m["auth.signout"]()}
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
