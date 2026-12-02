import Link from "next/link";

export default function AuthVerifyRequestPage() {
  return (
    <main className="bg-background text-foreground min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 px-6 py-16">
        <p className="text-sm tracking-[0.2em] text-stone-500 uppercase">
          Mehmooda Aftab
        </p>
        <h1 className="font-display text-4xl tracking-tight text-stone-900">
          Check your email
        </h1>
        <p className="text-sm text-stone-600">
          If delivery succeeded, a Magic Link is on its way. The link expires in
          15 minutes and can be used once. Opening it signs you in or creates a
          customer account when you are new.
        </p>
        <p className="text-sm text-stone-500">
          Did not receive it? Return to{" "}
          <Link
            href="/auth/login"
            className="text-stone-800 underline underline-offset-2"
          >
            sign in
          </Link>{" "}
          and request another link.
        </p>
      </div>
    </main>
  );
}
