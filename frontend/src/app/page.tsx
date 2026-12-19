"use client";

import { useEffect, useState } from "react";

type HealthResponse = {
  status: string;
  service: string;
};

type State =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse }
  | { kind: "error"; message: string };

export default function HomePage() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
    if (!apiUrl) {
      setState({ kind: "error", message: "NEXT_PUBLIC_API_URL is not set." });
      return;
    }

    const controller = new AbortController();
    fetch(`${apiUrl}/api/health/`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as HealthResponse;
        setState({ kind: "ok", data });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : "Request failed";
        setState({ kind: "error", message });
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-xl font-semibold tracking-tight">kiln</h1>
      <p className="mt-4 text-sm text-neutral-700">
        Backend status:{" "}
        {state.kind === "loading" && <span>checking...</span>}
        {state.kind === "ok" && (
          <span className="font-medium text-emerald-700">
            {state.data.status} ({state.data.service})
          </span>
        )}
        {state.kind === "error" && (
          <span className="font-medium text-red-700">
            unavailable ({state.message})
          </span>
        )}
      </p>
    </main>
  );
}
