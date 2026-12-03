"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { ArrowLeft, KeyRound, Loader2 } from "lucide-react";
import { authApi } from "@/app/lib/authApi";

type Step = "email" | "questions" | "password";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [questions, setQuestions] = useState<{ id: number; question: string }[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === "email") {
      run(async () => {
        const res = await authApi.resetRequest(email.trim());
        setQuestions(res.questions);
        setStep("questions");
      });
    } else if (step === "questions") {
      if (questions.some((q) => !answers[q.id]?.trim())) return toast.error("Answer every question.");
      run(async () => {
        const res = await authApi.resetVerify(
          email.trim(),
          questions.map((q) => ({ question_id: q.id, answer: answers[q.id].trim() }))
        );
        setResetToken(res.reset_token);
        setStep("password");
      });
    } else {
      if (password.length < 8) return toast.error("Use at least 8 characters.");
      if (password !== confirm) return toast.error("The passwords don't match.");
      run(async () => {
        await authApi.resetConfirm(resetToken, password);
        toast.success("Password reset. Sign in with your new password.");
        router.replace("/auth/login");
      });
    }
  };

  const titles: Record<Step, [string, string]> = {
    email: ["Reset your password", "Enter the email address of your CEO account."],
    questions: ["Security questions", "Answer the questions you chose when your account was set up."],
    password: ["Choose a new password", "Use at least 8 characters, mixing letters and numbers."],
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary-text">
          <KeyRound className="size-5" aria-hidden />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-foreground">{titles[step][0]}</h1>
        <p className="mt-1.5 text-sm text-muted">{titles[step][1]}</p>

        <form onSubmit={submit} className="mt-8 space-y-5">
          {step === "email" && (
            <div>
              <label htmlFor="email" className="label">
                Email address
              </label>
              <input id="email" type="email" required autoFocus className="input py-2.5" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          )}

          {step === "questions" &&
            questions.map((q, i) => (
              <div key={q.id}>
                <label htmlFor={`q-${q.id}`} className="label">
                  {q.question}
                </label>
                <input
                  id={`q-${q.id}`}
                  required
                  autoFocus={i === 0}
                  autoComplete="off"
                  className="input py-2.5"
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                />
              </div>
            ))}

          {step === "password" && (
            <>
              <div>
                <label htmlFor="pw" className="label">
                  New password
                </label>
                <input id="pw" type="password" autoComplete="new-password" required autoFocus className="input py-2.5" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div>
                <label htmlFor="pw2" className="label">
                  Confirm new password
                </label>
                <input id="pw2" type="password" autoComplete="new-password" required className="input py-2.5" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </div>
            </>
          )}

          <button type="submit" disabled={busy} className="btn btn-primary btn-lg w-full">
            {busy && <Loader2 className="size-4 animate-spin" />}
            {step === "email" ? "Continue" : step === "questions" ? "Verify answers" : "Reset password"}
          </button>
        </form>

        <Link href="/auth/login" className="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-primary-text hover:underline">
          <ArrowLeft className="size-4" /> Back to sign in
        </Link>
      </div>
    </main>
  );
}
