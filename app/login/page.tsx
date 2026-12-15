import { resetDemoData, switchPersona } from "@/app/actions";
import { demoPersonas } from "@/lib/session";
import { SignInForm } from "./SignInForm";

export const metadata = { title: "Sign in" };

/**
 * Sign-in page. Demo mode: the email selects a demo persona (any password).
 * Pages never require signing in: without a session the default buyer persona is used.
 */
export default function LoginPage() {
  const groups = demoPersonas();
  return (
    <div className="mx-auto grid max-w-5xl gap-12 px-4 py-12 md:grid-cols-2">
      <section aria-labelledby="signin-title">
        <h1 id="signin-title" className="text-2xl font-bold text-[#1A1A1E]">Sign in</h1>
        <p className="mt-2 text-sm text-[#6C757D]">Sign in to your Tidewalk wholesale account to see your prices, orders and quotes.</p>
        <SignInForm />
      </section>

      <section aria-labelledby="demo-title" className="md:border-l md:border-[#D2D2D2] md:pl-12">
        <h2 id="demo-title" className="text-lg font-bold text-[#1A1A1E]">Demo accounts</h2>
        <p className="mt-1 text-sm text-[#6C757D]">Pick a persona to see the store as them. Any password works with their email.</p>
        <div className="mt-4 space-y-5">
          {groups.map((g) => (
            <div key={g.group}>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8E8E8E]">{g.label}</h3>
              <ul className="mt-2 divide-y divide-[#F4F4F4]">
                {g.personas.map((p) => (
                  <li key={p.id}>
                    <form action={switchPersona} className="flex items-center justify-between gap-3 py-2">
                      <input type="hidden" name="userId" value={p.id} />
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold text-[#1A1A1E]">{p.name}</p>
                        <p className="truncate text-xs text-[#6C757D]">{[p.organizationName ?? "Tidewalk Footwear", p.unitName ?? p.title].join(" · ")}</p>
                      </div>
                      <button className="shrink-0 rounded-full border border-[#1A1A1E] px-4 py-1.5 text-xs font-semibold hover:bg-[#1A1A1E] hover:text-white" aria-label={`Continue as ${p.name}`}>
                        Continue
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <form action={resetDemoData} className="mt-6">
          <button className="text-xs text-[#6C757D] underline">Reset demo data</button>
        </form>
      </section>
    </div>
  );
}
