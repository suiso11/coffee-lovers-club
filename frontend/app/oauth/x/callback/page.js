"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function XOAuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const oauth = searchParams.get("oauth");
    const oauthTokenId = searchParams.get("oauth_token_id") || "";
    const xUsername = searchParams.get("x_username") || "";
    const message = searchParams.get("message") || "";

    if (oauth === "success" && oauthTokenId) {
      localStorage.setItem("x_oauth_token_id", oauthTokenId);
      localStorage.setItem("x_oauth_username", xUsername);
      localStorage.removeItem("x_oauth_error");
    } else {
      localStorage.removeItem("x_oauth_token_id");
      localStorage.removeItem("x_oauth_username");
      localStorage.setItem("x_oauth_error", message || "Xログインに失敗しました。");
    }

    router.replace("/");
  }, [router, searchParams]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#f8f6f6] text-slate-800">
      <p className="text-sm font-semibold">Xログイン結果を処理しています...</p>
    </main>
  );
}

export default function XOAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-[#f8f6f6] text-slate-800">
          <p className="text-sm font-semibold">Xログイン結果を処理しています...</p>
        </main>
      }
    >
      <XOAuthCallbackContent />
    </Suspense>
  );
}
