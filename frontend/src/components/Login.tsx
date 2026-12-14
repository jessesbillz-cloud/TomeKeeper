import { useState, type FormEvent } from "react";

import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { BTN_PRIMARY, Card, FIELD } from "../ui/Card";


// Where the magic link should send the user back to. Resolves to the deployed
// origin + Vite base (e.g. https://jessesbillz-cloud.github.io/TomeKeeper/),
// or the dev server when running locally. The Supabase client is configured
// with detectSessionInUrl, so it picks the session up from the redirect.
const REDIRECT_TO =
  typeof window !== "undefined"
    ? window.location.origin + import.meta.env.BASE_URL
    : undefined;

type Mode = "link" | "password";

export function Login() {
  const { signIn } = useAuth();
  const [mode, setMode] = useState<Mode>("link");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      if (mode === "link") {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: REDIRECT_TO },
        });
        if (error) throw error;
        setInfo(
          "Check your email for a sign-in link. Open it on this device and you'll be signed in automatically.",
        );
      } else {
        await signIn(email, password);
        // On success, AuthProvider's onAuthStateChange swaps in the app.
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm">
        <Card
          title="TomeKeeper"
          padded
        >
          <p className="mb-5 text-center text-base text-ink-2">
            {mode === "link"
              ? "Enter your email and we'll send you a sign-in link"
              : "Sign in with your password"}
          </p>

          <label className="mb-1 block text-sm font-bold text-ink-2" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            className={`${FIELD} h-12 w-full ${mode === "link" ? "mb-4" : "mb-3"}`}
          />

          {mode === "password" && (
            <>
              <label className="mb-1 block text-sm font-bold text-ink-2" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="current-password"
                className={`${FIELD} mb-4 h-12 w-full`}
              />
            </>
          )}

          {error && (
            <div className="mb-3 rounded-lg border border-red-700 bg-red-950/60 p-3 text-sm text-red-200">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-3 rounded-lg border border-pink-500/50 bg-pink-950/50 p-3 text-sm text-ink">
              {info}
            </div>
          )}

          <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} h-12 w-full text-base`}>
            {submitting
              ? mode === "link"
                ? "Sending link…"
                : "Signing in…"
              : mode === "link"
                ? "Email me a sign-in link"
                : "Sign in"}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === "link" ? "password" : "link"));
              setError(null);
              setInfo(null);
            }}
            className="mt-4 w-full text-sm font-bold text-ink-3 underline hover:text-ink"
          >
            {mode === "link"
              ? "Prefer a password? Sign in with password"
              : "Email me a sign-in link instead"}
          </button>
        </Card>
      </form>
    </div>
  );
}
