import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = {
  title: { absolute: "Admin" },
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[400px] flex-1 flex-col justify-center px-5 py-6 sm:px-8">
      <h1 className="mb-8 text-title">Owner login</h1>
      <LoginForm />
    </main>
  );
}
