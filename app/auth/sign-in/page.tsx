import { Suspense } from "react";
import { SignInForm } from "@/components/social/sign-in-form";

export const metadata = { title: "Sign in – CallSheet" };

export default function SignInPage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <Suspense><SignInForm /></Suspense>
    </main>
  );
}
