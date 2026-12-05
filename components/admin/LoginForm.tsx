"use client";

import { useActionState, useState } from "react";
import { login, type LoginState } from "@/app/admin/actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";

// Spec 3.2 "Login".
export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, {});
  const [password, setPassword] = useState("");

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
        error={state.error}
        required
      />
      <Button type="submit" disabled={pending || password.length === 0}>
        Log in
      </Button>
    </form>
  );
}
