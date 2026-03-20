"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function XOAuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const oauth = searchParams.get("oauth");
    const xUsername = searchParams.get("x_username") || "";
    const message = searchParams.get("message") || "Xログインに失敗しました。";

    if (oauth === "success") {
      router.replace(`/?oauth=success&x_username=${encodeURIComponent(xUsername)}`);
      return;
    }

    router.replace(`/?oauth=error&message=${encodeURIComponent(message)}`);
  }, [router, searchParams]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#f8f6f6] text-slate-800">
      <p className="text-sm font-semibold">Xログイン結果を確認しています..</p>
    </main>
  );
}

export default function XOAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-[#f8f6f6] text-slate-800">
          <p className="text-sm font-semibold">Xログイン結果を確認しています..</p>
        </main>
      }
    >
      <XOAuthCallbackContent />
    </Suspense>
  );
}
