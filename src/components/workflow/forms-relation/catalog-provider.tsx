"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { FormsCatalog } from "@/lib/forms-relation";
import { useWorkflowStore } from "@/store/workflow-store";

const CatalogContext = createContext<FormsCatalog | null>(null);

export function useFormsCatalog() {
  const catalog = useContext(CatalogContext);
  if (!catalog) throw new Error("Forms catalog is unavailable.");
  return catalog;
}

async function loadCatalog(account: string, signal: AbortSignal): Promise<FormsCatalog> {
  if (
    process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_AUTH_BYPASS === "1" &&
    account === "dev-bypass" &&
    ["localhost", "127.0.0.1"].includes(window.location.hostname)
  ) {
    const { default: catalog } = await import("@/data/forms-relationships.json");
    return { ...catalog, stages: catalog.stages as FormsCatalog["stages"] };
  }

  const response = await fetch("/api/forms/catalog", {
    headers: { "x-workflow-account": account },
    signal,
  });
  if (!response.ok) throw new Error(`Forms catalog request failed with ${response.status}.`);
  return response.json();
}

export function FormsCatalogProvider({ children }: { children: ReactNode }) {
  const account = useWorkflowStore((state) => state.authUser?.id);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ account: string; catalog: FormsCatalog | null } | null>(
    null,
  );

  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    void loadCatalog(account, controller.signal).then(
      (catalog) => {
        if (!controller.signal.aborted) setResult({ account, catalog });
      },
      () => {
        if (!controller.signal.aborted) setResult({ account, catalog: null });
      },
    );
    return () => controller.abort();
  }, [account, attempt]);

  if (!result || result.account !== account)
    return <p className="p-5 text-sm text-muted-foreground">Loading issued forms…</p>;

  if (!result.catalog)
    return (
      <div className="space-y-2 p-5 text-sm">
        <p role="alert">The issued forms catalog could not be loaded.</p>
        <button
          type="button"
          className="rounded-md border px-3 py-1.5 font-semibold hover:bg-muted"
          onClick={() => {
            setResult(null);
            setAttempt((value) => value + 1);
          }}
        >
          Try again
        </button>
      </div>
    );

  return <CatalogContext.Provider value={result.catalog}>{children}</CatalogContext.Provider>;
}
