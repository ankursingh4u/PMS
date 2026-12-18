import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { Button } from "@hotel-suite/ui";
import { api } from "../lib/api-client";
import { useAuth } from "../lib/auth-context";

interface PinUser {
  id: string;
  name: string;
}

export function PinLoginPage() {
  const { pinLogin } = useAuth();
  const navigate = useNavigate();
  const { data: users } = useQuery<PinUser[]>({
    queryKey: ["pin-login-users"],
    queryFn: () => api.get("/auth/pin-login/users"),
  });

  const [selected, setSelected] = useState<PinUser | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!selected || pin.length !== 4) return;
    setError(null);
    setSubmitting(true);
    try {
      await pinLogin(selected.id, pin);
      navigate("/setup/floors");
    } catch (err) {
      setError((err as Error).message);
      setPin("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-4">
      <h1 className="text-xl font-semibold">PIN login</h1>

      {!selected ? (
        <div className="grid grid-cols-2 gap-2">
          {(users ?? []).map((user) => (
            <Button key={user.id} variant="outline" onClick={() => setSelected(user)}>
              {user.name}
            </Button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Hi, {selected.name}. Enter your 4-digit PIN.</p>
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            className="rounded-md border border-input bg-background p-2 text-center text-2xl tracking-widest"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button onClick={handleSubmit} disabled={pin.length !== 4 || submitting}>
              Go
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setSelected(null);
                setPin("");
              }}
            >
              Back
            </Button>
          </div>
        </div>
      )}

      <p className="text-center text-sm text-muted-foreground">
        <Link to="/login" className="underline">
          Use email and password instead
        </Link>
      </p>
    </main>
  );
}
