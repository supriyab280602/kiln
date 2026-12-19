"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FILTER_CATEGORIES,
  GATE_SCENARIOS,
  GATE_WORKFLOWS,
  HYGIENE_ITEMS,
  PIPELINE_STAGES,
  REPO_META,
  type GateCheckOutcome,
  type StageCategory,
} from "@/data/pipeline";

type HealthResponse = {
  status: string;
  service: string;
};

type HealthState =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse; latencyMs: number; checkedAt: string }
  | { kind: "error"; message: string; checkedAt: string };

function formatTimestamp(date: Date): string {
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function outcomeLabel(outcome: GateCheckOutcome): string {
  if (outcome === "block") return "BLOCK";
  if (outcome === "skipped") return "SKIP";
  return "PASS";
}

function outcomeStyle(outcome: GateCheckOutcome): string {
  if (outcome === "block") {
    return "border-[#f3f2ef] bg-[#f3f2ef] text-[#0b0b0c]";
  }
  if (outcome === "skipped") {
    return "border-[#26262a] bg-[#0b0b0c] text-[#9e9b95]";
  }
  return "border-[#26262a] bg-[#141416] text-[#f3f2ef]";
}

export default function HomePage() {
  const [health, setHealth] = useState<HealthState>({ kind: "loading" });
  const [activeCategory, setActiveCategory] = useState<"All" | StageCategory>(
    "All",
  );
  const [selectedStageId, setSelectedStageId] = useState<string | null>("04");
  const [scenarioId, setScenarioId] = useState<string>(GATE_SCENARIOS[2].id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const checkHealth = useCallback(async (signal?: AbortSignal) => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
    if (!apiUrl) {
      setHealth({
        kind: "error",
        message: "NEXT_PUBLIC_API_URL not set",
        checkedAt: formatTimestamp(new Date()),
      });
      return;
    }

    setHealth({ kind: "loading" });
    const started = performance.now();
    try {
      const res = await fetch(`${apiUrl}/api/health/`, {
        signal,
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as HealthResponse;
      setHealth({
        kind: "ok",
        data,
        latencyMs: Math.round(performance.now() - started),
        checkedAt: formatTimestamp(new Date()),
      });
    } catch (err: unknown) {
      if (signal?.aborted) return;
      const message = err instanceof Error ? err.message : "Request failed";
      setHealth({
        kind: "error",
        message,
        checkedAt: formatTimestamp(new Date()),
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  const handleCopy = useCallback(async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1500);
    } catch {
      setCopiedKey(null);
    }
  }, []);

  const visibleStages =
    activeCategory === "All"
      ? PIPELINE_STAGES
      : PIPELINE_STAGES.filter((s) => s.category === activeCategory);

  const inspectedStage =
    PIPELINE_STAGES.find((s) => s.stage === selectedStageId) ?? null;

  const activeScenario =
    GATE_SCENARIOS.find((s) => s.id === scenarioId) ?? GATE_SCENARIOS[0];

  const hasBlock = GATE_WORKFLOWS.some(
    (wf) => activeScenario.outcomes[wf] === "block",
  );

  return (
    <div className="min-h-screen bg-[#0b0b0c] text-[#f3f2ef]">
      <header className="border-b border-[#26262a] bg-[#0b0b0c]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-baseline gap-3">
            <h1 className="text-lg font-semibold tracking-tight text-[#f3f2ef]">
              {REPO_META.name}
            </h1>
            <span className="font-mono text-xs text-[#9e9b95]">
              branch:{REPO_META.branch}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 border border-[#26262a] bg-[#141416] px-2.5 py-1 font-mono text-xs text-[#f3f2ef]">
              <span
                aria-hidden="true"
                className={
                  health.kind === "ok"
                    ? "h-1.5 w-1.5 rounded-full bg-[#f3f2ef]"
                    : health.kind === "error"
                      ? "h-1.5 w-1.5 rounded-full border border-[#9e9b95] bg-transparent"
                      : "h-1.5 w-1.5 rounded-full bg-[#9e9b95]"
                }
              />
              {health.kind === "ok" && `live · ${health.data.service}`}
              {health.kind === "error" && "offline"}
              {health.kind === "loading" && "checking"}
            </span>

            <button
              type="button"
              onClick={() => void checkHealth()}
              disabled={health.kind === "loading"}
              className="border border-[#26262a] bg-[#141416] px-3 py-1 text-xs font-medium text-[#f3f2ef] hover:border-[#9e9b95] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Refresh health
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-6 py-8">
        {/* Live backend health probe */}
        <section
          aria-labelledby="backend-health-heading"
          className="border border-[#26262a] bg-[#141416] px-5 py-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h2
                id="backend-health-heading"
                className="text-xs font-medium uppercase tracking-wider text-[#9e9b95]"
              >
                Backend Health
              </h2>
              <span className="border border-[#26262a] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#f3f2ef]">
                Live probe
              </span>
            </div>
            <span className="font-mono text-xs text-[#9e9b95]">
              GET /api/health/
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
            <p className="font-mono text-sm text-[#f3f2ef]">
              {health.kind === "ok" && (
                <>
                  status: {health.data.status} · service: {health.data.service}
                </>
              )}
              {health.kind === "error" && <>unavailable · {health.message}</>}
              {health.kind === "loading" && <>requesting /api/health/...</>}
            </p>
            <p className="font-mono text-xs text-[#9e9b95]">
              {health.kind === "ok" &&
                `${health.latencyMs}ms · checked ${health.checkedAt}`}
              {health.kind === "error" && `checked ${health.checkedAt}`}
            </p>
          </div>
        </section>

        {/* Digest & secret hygiene summary strip */}
        <section aria-labelledby="hygiene-heading">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2
              id="hygiene-heading"
              className="text-xs font-medium uppercase tracking-wider text-[#9e9b95]"
            >
              Digest &amp; Secret Hygiene
            </h2>
            <span className="border border-[#26262a] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#9e9b95]">
              {REPO_META.sourceLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 border border-[#26262a] bg-[#141416] sm:grid-cols-2 lg:grid-cols-4">
            {HYGIENE_ITEMS.map((item, idx) => (
              <div
                key={item.label}
                className={[
                  "px-4 py-3.5",
                  idx > 0 ? "border-t border-[#26262a] sm:border-t-0" : "",
                  idx % 2 === 1 ? "sm:border-l sm:border-[#26262a]" : "",
                  idx >= 2
                    ? "sm:border-t sm:border-[#26262a] lg:border-t-0"
                    : "",
                  idx === 2 ? "lg:border-l lg:border-[#26262a]" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <p className="text-[11px] uppercase tracking-wider text-[#9e9b95]">
                  {item.label}
                </p>
                <p className="mt-1 font-mono text-sm text-[#f3f2ef]">
                  {item.value}
                </p>
                <p className="mt-0.5 text-xs text-[#9e9b95]">{item.note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Stage 1-6 pipeline & interactive inspector */}
        <section aria-labelledby="pipeline-heading">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2
                id="pipeline-heading"
                className="text-xs font-medium uppercase tracking-wider text-[#9e9b95]"
              >
                Delivery Pipeline &amp; Security Gates
              </h2>
              <span className="border border-[#26262a] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#9e9b95]">
                {REPO_META.sourceLabel}
              </span>
            </div>

            <div
              role="group"
              aria-label="Filter pipeline stages"
              className="flex flex-wrap gap-1.5"
            >
              {FILTER_CATEGORIES.map((category) => {
                const selected = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setActiveCategory(category)}
                    className={
                      selected
                        ? "border border-[#f3f2ef] bg-[#f3f2ef] px-2.5 py-1 text-[11px] font-medium text-[#0b0b0c]"
                        : "border border-[#26262a] bg-[#141416] px-2.5 py-1 text-[11px] text-[#9e9b95] hover:border-[#9e9b95] hover:text-[#f3f2ef]"
                    }
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto border border-[#26262a] bg-[#141416]">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#26262a] text-[11px] uppercase tracking-wider text-[#9e9b95]">
                  <th className="px-4 py-2.5 font-medium">Stage</th>
                  <th className="px-4 py-2.5 font-medium">Tool</th>
                  <th className="px-4 py-2.5 font-medium">File</th>
                  <th className="px-4 py-2.5 font-medium">Gate Rule</th>
                  <th className="px-4 py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26262a] text-sm">
                {visibleStages.map((row) => {
                  const isSelected = selectedStageId === row.stage;
                  return (
                    <tr
                      key={row.stage}
                      onClick={() =>
                        setSelectedStageId(isSelected ? null : row.stage)
                      }
                      className={
                        isSelected
                          ? "cursor-pointer bg-[#1c1c1f] align-top"
                          : "cursor-pointer align-top hover:bg-[#19191c]"
                      }
                    >
                      <td className="px-4 py-3 font-mono text-xs text-[#f3f2ef]">
                        <span className="text-[#9e9b95]">{row.stage}</span>{" "}
                        {row.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#f3f2ef]">
                        {row.tool}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#9e9b95]">
                        {row.workflow}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#9e9b95]">
                        {row.gateRule}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-block border border-[#26262a] bg-[#0b0b0c] px-2 py-0.5 font-mono text-[11px] text-[#f3f2ef]">
                          {row.stateLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {inspectedStage && (
            <div className="mt-3 border border-[#26262a] bg-[#141416] px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="font-mono text-xs text-[#9e9b95]">
                    Stage {inspectedStage.stage} Inspector
                  </span>
                  <h3 className="text-sm font-medium text-[#f3f2ef]">
                    {inspectedStage.name}
                  </h3>
                  <span className="font-mono text-xs text-[#9e9b95]">
                    {inspectedStage.workflowFile}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStageId(null)}
                  className="text-xs text-[#9e9b95] hover:text-[#f3f2ef]"
                >
                  Close
                </button>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#9e9b95]">
                    Failure Mode
                  </p>
                  <p className="mt-1 text-xs text-[#f3f2ef]">
                    {inspectedStage.failureMode}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#9e9b95]">
                    Pass Criteria
                  </p>
                  <p className="mt-1 text-xs text-[#f3f2ef]">
                    {inspectedStage.passCriteria}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-[#26262a] bg-[#0b0b0c] px-3 py-2">
                <code className="overflow-x-auto font-mono text-xs text-[#f3f2ef]">
                  {inspectedStage.demoCommand}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      `stage-${inspectedStage.stage}`,
                      inspectedStage.demoCommand,
                    )
                  }
                  className="shrink-0 border border-[#26262a] bg-[#141416] px-2.5 py-1 font-mono text-[11px] text-[#f3f2ef] hover:border-[#9e9b95]"
                >
                  {copiedKey === `stage-${inspectedStage.stage}`
                    ? "Copied"
                    : "Copy command"}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Client-side Gate Simulator */}
        <section aria-labelledby="simulator-heading">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="simulator-heading"
                className="text-xs font-medium uppercase tracking-wider text-[#9e9b95]"
              >
                Gate Simulator
              </h2>
              <span className="border border-[#26262a] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#9e9b95]">
                {REPO_META.simulationLabel}
              </span>
            </div>
            <span className="font-mono text-xs text-[#9e9b95]">
              Result: {hasBlock ? "PR blocked / deploy halted" : "Promotes to staging -> prod approval"}
            </span>
          </div>

          <div className="border border-[#26262a] bg-[#141416] p-5">
            <div
              role="group"
              aria-label="Select gate scenario"
              className="flex flex-wrap gap-2"
            >
              {GATE_SCENARIOS.map((scenario) => {
                const selected = scenario.id === activeScenario.id;
                return (
                  <button
                    key={scenario.id}
                    type="button"
                    onClick={() => setScenarioId(scenario.id)}
                    className={
                      selected
                        ? "border border-[#f3f2ef] bg-[#f3f2ef] px-3 py-1.5 text-xs font-medium text-[#0b0b0c]"
                        : "border border-[#26262a] bg-[#0b0b0c] px-3 py-1.5 text-xs text-[#9e9b95] hover:border-[#9e9b95] hover:text-[#f3f2ef]"
                    }
                  >
                    {scenario.label}
                  </button>
                );
              })}
            </div>

            <p className="mt-3 text-xs text-[#9e9b95]">
              {activeScenario.summary}
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {GATE_WORKFLOWS.map((wf) => {
                const outcome = activeScenario.outcomes[wf];
                return (
                  <div
                    key={wf}
                    className="border border-[#26262a] bg-[#0b0b0c] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#f3f2ef]">
                        {wf}
                      </span>
                      <span
                        className={`border px-1.5 py-0.5 font-mono text-[10px] ${outcomeStyle(outcome)}`}
                      >
                        {outcomeLabel(outcome)}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[#9e9b95]">
                      {activeScenario.detail[wf]}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-[#26262a] bg-[#0b0b0c] px-3 py-2">
              <code className="overflow-x-auto font-mono text-xs text-[#f3f2ef]">
                {activeScenario.command}
              </code>
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    `scenario-${activeScenario.id}`,
                    activeScenario.command,
                  )
                }
                className="shrink-0 border border-[#26262a] bg-[#141416] px-2.5 py-1 font-mono text-[11px] text-[#f3f2ef] hover:border-[#9e9b95]"
              >
                {copiedKey === `scenario-${activeScenario.id}`
                  ? "Copied"
                  : "Copy command"}
              </button>
            </div>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#26262a] pt-4 font-mono text-[11px] text-[#9e9b95]">
          <span>{REPO_META.backendStack}</span>
          <span>{REPO_META.frontendStack}</span>
        </footer>
      </main>
    </div>
  );
}
