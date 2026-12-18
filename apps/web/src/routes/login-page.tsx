import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { Button } from "@hotel-suite/ui";
import { useAuth } from "../lib/auth-context";

export function LoginPage() {
  const { tenant, setTenantSubdomain, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/setup/floors");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-4">
      <h1 className="text-xl font-semibold">Sign in</h1>

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-muted-foreground">Hotel (local dev only)</span>
        <select
          className="rounded-md border border-input bg-background p-2"
          value={tenant}
          onChange={(e) => setTenantSubdomain(e.target.value)}
        >
          <option value="sunrise">sunrise</option>
          <option value="moonlight">moonlight</option>
        </select>
      </label>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Email</span>
          <input
            type="email"
            className="rounded-md border border-input bg-background p-2"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Password</span>
          <input
            type="password"
            className="rounded-md border border-input bg-background p-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button type="submit" disabled={submitting}>
          Sign in
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Captain? <Link to="/pin-login" className="underline">Use a PIN instead</Link>
      </p>
    </main>
  );
}
