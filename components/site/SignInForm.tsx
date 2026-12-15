import Link from "next/link";
import { cx } from "./cx";

export type SignInFormProps = {
  /** Server action; receives `login` (username or email), `password` and `redirectTo` (when set). */
  action: (formData: FormData) => void | Promise<void>;
  /** Message shown above the fields (wrong password, locked account...). */
  error?: string;
  /** Disables the button and shows "Signing in…" (pass useActionState's pending). */
  pending?: boolean;
  /** Prefills the username / email field. */
  defaultLogin?: string;
  /** @deprecated alias of `defaultLogin`. */
  defaultEmail?: string;
  redirectTo?: string;
  forgotHref?: string;
  title?: string;
  className?: string;
};

/** Source-style sign-in card: email, password, square black "Sign in", B2B account note. */
export function SignInForm({ action, error, pending, defaultLogin, defaultEmail, redirectTo, forgotHref = "/login?forgot=1", title = "Sign in", className }: SignInFormProps) {
  return (
    <section className={cx("tw-signin", className)} aria-labelledby="tw-signin-title">
      <h1 id="tw-signin-title" className="tw-signin__title">
        {title}
      </h1>
      <p className="tw-signin__sub">Wholesale customers and sales reps</p>
      <form action={action} className="tw-signin__form">
        {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}
        {error ? (
          <p className="tw-signin__error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="tw-field">
          <label htmlFor="tw-signin-login">Username or email</label>
          <input
            id="tw-signin-login"
            name="login"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="username"
            required
            defaultValue={defaultLogin ?? defaultEmail}
            aria-invalid={error ? true : undefined}
          />
        </div>
        <div className="tw-field">
          <label htmlFor="tw-signin-password">Password</label>
          <input id="tw-signin-password" name="password" type="password" autoComplete="current-password" required aria-invalid={error ? true : undefined} />
        </div>
        <Link href={forgotHref} className="tw-signin__forgot">
          Forgot password?
        </Link>
        <button type="submit" className="tw-btn tw-btn--square tw-btn--block" disabled={pending} aria-busy={pending || undefined}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <div className="tw-signin__note">
        <p className="tw-signin__note-title">New to Tidewalk wholesale?</p>
        <p>Accounts are created by your company admin. Ask them for an invite, or contact your Tidewalk sales rep.</p>
      </div>
    </section>
  );
}
