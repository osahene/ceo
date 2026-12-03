/**
 * Calls to this app's BFF auth routes. Tokens never reach the browser:
 * the BFF stores them in httpOnly cookies and returns only the user.
 */
export type SessionUser = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  full_name: string;
  email: string;
  role: string;
  apps: string[];
};

async function post<T>(url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new Error("You're offline. Connect to the internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail =
      data?.detail ||
      data?.non_field_errors?.[0] ||
      (typeof data === "object" && Object.values(data)[0]?.toString()) ||
      "Something went wrong.";
    throw new Error(detail);
  }
  return data as T;
}

export const authApi = {
  login: (email: string, password: string) => post<{ user: SessionUser }>("/api/auth/login", { email, password }),
  logout: () => post<{ detail: string }>("/api/auth/logout"),
  resetRequest: (email: string) =>
    post<{ questions: { id: number; question: string }[] }>("/api/auth/password-reset/request", { email }),
  resetVerify: (email: string, answers: { question_id: number; answer: string }[]) =>
    post<{ reset_token: string }>("/api/auth/password-reset/verify-answers", { email, answers }),
  resetConfirm: (reset_token: string, new_password: string) =>
    post<{ detail: string }>("/api/auth/password-reset/confirm", { reset_token, new_password }),
};
