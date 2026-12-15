import { EmptyState } from "@/components/site";
import { bffBaseUrl } from "@/lib/bff/client";
import { SignInForm } from "./SignInForm";

export const metadata = { title: "Sign in" };

/**
 * Sign-in page. With BFF_URL set, the form posts to the BFF's sign-in endpoint
 * (lib/bff-auth.ts); users are the VTEX users created in the seglobal4 admin.
 */
export default function LoginPage() {
  const connected = Boolean(bffBaseUrl());
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-bold text-[var(--tw-ink,#1A1A1E)]">Sign in</h1>
      <p className="mt-2 text-sm text-[var(--tw-muted,#6C757D)]">Sign in to your Tidewalk wholesale account to see your prices, orders and quotes.</p>
      {connected ? (
        <SignInForm />
      ) : (
        <div className="mt-6">
          <EmptyState kind="bff" title="Sign-in needs the BFF" message="Users sign in with the VTEX account created for them in the admin, through the BFF. Set BFF_URL to connect it." />
        </div>
      )}
    </div>
  );
}
