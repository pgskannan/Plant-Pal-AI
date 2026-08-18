import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import type { ConfirmationResult } from "firebase/auth";

export default function Login() {
  const {
    signInWithGoogle,
    signInWithFacebook,
    signInWithApple,
    signInWithEmail,
    signUpWithEmail,
    startPhoneSignIn
  } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function withBusy(fn: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await fn();
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    await withBusy(async () => {
      if (isSignUp) await signUpWithEmail(email, password);
      else await signInWithEmail(email, password);
    });
  }

  async function handlePhoneStart(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await startPhoneSignIn(phone, "recaptcha-container");
      setConfirmation(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the code. Check the number and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePhoneConfirm(e: FormEvent) {
    e.preventDefault();
    if (!confirmation) return;
    await withBusy(async () => {
      await confirmation.confirm(otp);
    });
  }

  return (
    <div className="min-h-full flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-navy">PlantPal AI</h1>
          <p className="text-stone text-sm">Photograph a plant. Know what's wrong. Fix it.</p>
        </div>

        <div className="space-y-2">
          <button
            disabled={busy}
            onClick={() => withBusy(signInWithGoogle)}
            className="w-full rounded-lg border border-gray-300 bg-white py-2.5 font-medium hover:bg-gray-50 disabled:opacity-50"
          >
            Continue with Google
          </button>
          <button
            disabled={busy}
            onClick={() => withBusy(signInWithFacebook)}
            className="w-full rounded-lg bg-[#1877F2] text-white py-2.5 font-medium hover:opacity-90 disabled:opacity-50"
          >
            Continue with Facebook
          </button>
          <button
            disabled={busy}
            onClick={() => withBusy(signInWithApple)}
            className="w-full rounded-lg bg-black text-white py-2.5 font-medium hover:opacity-90 disabled:opacity-50"
          >
            Continue with Apple
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-stone">
          <div className="h-px flex-1 bg-gray-200" />
          or
          <div className="h-px flex-1 bg-gray-200" />
        </div>

        <div className="flex gap-2 text-sm">
          <button
            onClick={() => setMode("email")}
            className={`flex-1 rounded-md py-1.5 ${mode === "email" ? "bg-brand text-white" : "bg-white border border-gray-300"}`}
          >
            Email
          </button>
          <button
            onClick={() => setMode("phone")}
            className={`flex-1 rounded-md py-1.5 ${mode === "phone" ? "bg-brand text-white" : "bg-white border border-gray-300"}`}
          >
            Phone
          </button>
        </div>

        {mode === "email" && (
          <form onSubmit={handleEmailSubmit} className="space-y-3">
            <input
              type="email"
              required
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
            <button
              disabled={busy}
              type="submit"
              className="w-full rounded-lg bg-leaf text-white py-2.5 font-medium disabled:opacity-50"
            >
              {isSignUp ? "Create account" : "Sign in"}
            </button>
            <button
              type="button"
              onClick={() => setIsSignUp((v) => !v)}
              className="w-full text-center text-sm text-brand underline"
            >
              {isSignUp ? "Already have an account? Sign in" : "New here? Create an account"}
            </button>
          </form>
        )}

        {mode === "phone" && (
          <div className="space-y-3">
            {!confirmation ? (
              <form onSubmit={handlePhoneStart} className="space-y-3">
                <input
                  type="tel"
                  required
                  placeholder="+1 555 123 4567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
                <div id="recaptcha-container" />
                <button
                  disabled={busy}
                  type="submit"
                  className="w-full rounded-lg bg-leaf text-white py-2.5 font-medium disabled:opacity-50"
                >
                  Send code
                </button>
              </form>
            ) : (
              <form onSubmit={handlePhoneConfirm} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
                <button
                  disabled={busy}
                  type="submit"
                  className="w-full rounded-lg bg-leaf text-white py-2.5 font-medium disabled:opacity-50"
                >
                  Verify & sign in
                </button>
              </form>
            )}
          </div>
        )}

        {error && <p className="text-sm text-red-600 text-center">{error}</p>}
      </div>
    </div>
  );
}
