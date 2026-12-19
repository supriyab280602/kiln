export type StageCategory = "Secrets" | "SCA" | "Containers" | "Deploy";

export type PipelineStage = {
  stage: string;
  name: string;
  category: StageCategory;
  tool: string;
  workflow: string;
  workflowFile: string;
  gateRule: string;
  stateLabel: string;
  failureMode: string;
  passCriteria: string;
  demoCommand: string;
};

export type GateCheckKey =
  | "secrets.yml"
  | "sca.yml"
  | "container-security.yml"
  | "deploy.yml";

export type GateCheckOutcome = "pass" | "block" | "skipped";

export type GateScenario = {
  id: string;
  label: string;
  summary: string;
  command: string;
  outcomes: Record<GateCheckKey, GateCheckOutcome>;
  detail: Record<GateCheckKey, string>;
};

export const FILTER_CATEGORIES: Array<"All" | StageCategory> = [
  "All",
  "Secrets",
  "SCA",
  "Containers",
  "Deploy",
];

export const GATE_WORKFLOWS: GateCheckKey[] = [
  "secrets.yml",
  "sca.yml",
  "container-security.yml",
  "deploy.yml",
];

export const REPO_META = {
  name: "kiln",
  branch: "main",
  sourceLabel: "Static manifest",
  simulationLabel: "Client simulation — not live CI",
  frontendStack: "next@15.5.31 (postcss override 8.5.35)",
  backendStack: "Django 5.2.3 + DRF 3.16.0",
} as const;

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    stage: "01",
    name: "Baseline",
    category: "Containers",
    tool: "DRF + Next.js",
    workflow: "local",
    workflowFile: "backend/kiln_backend/settings.py",
    gateRule: "Env-only SECRET_KEY; /api/health/ probe",
    stateLabel: "Configured",
    failureMode:
      "Missing DJANGO_SECRET_KEY raises ImproperlyConfigured on startup.",
    passCriteria:
      "manage.py check exits 0 and GET /api/health/ returns HTTP 200 JSON.",
    demoCommand: "cd backend; .\\venv\\Scripts\\python.exe manage.py check",
  },
  {
    stage: "02",
    name: "Container Hardening",
    category: "Containers",
    tool: "Docker",
    workflow: "Dockerfile",
    workflowFile: "backend/Dockerfile · frontend/Dockerfile",
    gateRule: "Multi-stage, non-root UID 10001, no-new-privileges",
    stateLabel: "Configured",
    failureMode:
      "Running as UID 0, baking .env into context, or setting ENV SECRET_KEY.",
    passCriteria:
      "Both images build cleanly and `id` reports non-root UID 10001.",
    demoCommand:
      "docker build -t kiln-backend:stage2 ./backend; docker run --rm --entrypoint id kiln-backend:stage2",
  },
  {
    stage: "03",
    name: "Secret Hygiene",
    category: "Secrets",
    tool: "Gitleaks",
    workflow: "secrets.yml",
    workflowFile: ".github/workflows/secrets.yml",
    gateRule: "fetch-depth: 0 scan; blocks leaked tokens/keys",
    stateLabel: "Gate active",
    failureMode:
      "Any matching API key/token in working tree or git commit history.",
    passCriteria:
      "Gitleaks exits 0 with .gitleaks.toml default rules (only .env.example allowlisted).",
    demoCommand:
      "gitleaks detect --source . --config .gitleaks.toml --no-git",
  },
  {
    stage: "04",
    name: "Dependency Scan (SCA)",
    category: "SCA",
    tool: "Trivy · npm audit · pip-audit",
    workflow: "sca.yml",
    workflowFile: ".github/workflows/sca.yml",
    gateRule: "Fail on HIGH / CRITICAL (no silent ignores)",
    stateLabel: "Gate active",
    failureMode:
      "Known HIGH or CRITICAL CVE in package-lock.json or requirements.txt.",
    passCriteria:
      "npm audit --omit=dev --audit-level=high, pip-audit, and trivy-fs all exit 0.",
    demoCommand: "cd frontend; npm audit --omit=dev --audit-level=high",
  },
  {
    stage: "05",
    name: "Container Scan & Sign",
    category: "Containers",
    tool: "Trivy · CycloneDX · Cosign",
    workflow: "container-security.yml",
    workflowFile: ".github/workflows/container-security.yml",
    gateRule: "SBOM artifact + keyless OIDC digest signing",
    stateLabel: "Gate active",
    failureMode:
      "Fixable HIGH/CRITICAL image CVE blocks push-and-sign on main.",
    passCriteria:
      "Trivy image scan exits 0, SBOM uploads, and Cosign signs @sha256 digest.",
    demoCommand:
      "trivy image --severity HIGH,CRITICAL --ignore-unfixed kiln-frontend:stage2",
  },
  {
    stage: "06",
    name: "Deploy Gate",
    category: "Deploy",
    tool: "GitHub Environments",
    workflow: "deploy.yml",
    workflowFile: ".github/workflows/deploy.yml",
    gateRule: "staging -> production approval + sha256 verify",
    stateLabel: "Gate active",
    failureMode:
      "Mutable :latest tag, invalid sha256 format, or failed Cosign verify.",
    passCriteria:
      "Valid ^sha256:[0-9a-f]{64}$ digests, staging guard green, prod reviewer approved.",
    demoCommand:
      "gh workflow run deploy.yml -f backend_digest=sha256:<64-hex> -f frontend_digest=sha256:<64-hex>",
  },
];

export const GATE_SCENARIOS: GateScenario[] = [
  {
    id: "leaked-key",
    label: "Leaked AWS Key",
    summary: "Synthetic AWS secret committed on a feature PR.",
    command:
      "git checkout -b demo/red-pr; Add-Content .env.demo.tmp 'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY'",
    outcomes: {
      "secrets.yml": "block",
      "sca.yml": "pass",
      "container-security.yml": "pass",
      "deploy.yml": "skipped",
    },
    detail: {
      "secrets.yml": "Gitleaks flags AWS secret pattern (exit 1).",
      "sca.yml": "Lockfiles clean for prod HIGH/CRITICAL.",
      "container-security.yml": "PR scans only; push-and-sign does not run.",
      "deploy.yml": "Blocked — merge prevented by branch protection.",
    },
  },
  {
    id: "unpatched-next",
    label: "Unpatched next@15.3.4",
    summary: "Pre-remediation lockfile carrying CVE-2025-66478.",
    command: "cd frontend; npm audit --omit=dev --audit-level=high",
    outcomes: {
      "secrets.yml": "pass",
      "sca.yml": "block",
      "container-security.yml": "block",
      "deploy.yml": "skipped",
    },
    detail: {
      "secrets.yml": "No secrets detected.",
      "sca.yml": "npm-audit exits 1 (2 high, 1 critical).",
      "container-security.yml": "Trivy image scan flags HIGH/CRITICAL in frontend.",
      "deploy.yml": "Blocked — workflow_run never triggers on failed scan.",
    },
  },
  {
    id: "remediated-next",
    label: "Remediated next@15.5.31 + override",
    summary: "Current main state with sharp fix and postcss 8.5.35 override.",
    command:
      "cd frontend; npm audit --omit=dev --audit-level=high; npm run build",
    outcomes: {
      "secrets.yml": "pass",
      "sca.yml": "pass",
      "container-security.yml": "pass",
      "deploy.yml": "pass",
    },
    detail: {
      "secrets.yml": "No secrets detected (fetch-depth: 0).",
      "sca.yml": "npm-audit reports 0 prod vulnerabilities (exit 0).",
      "container-security.yml": "Builds, produces SBOM, signs @sha256 on main.",
      "deploy.yml": "Auto-deploys staging; waits for prod reviewer approval.",
    },
  },
  {
    id: "mutable-latest",
    label: "Mutable :latest Digest",
    summary: "Manual deploy dispatch using a mutable tag instead of sha256.",
    command:
      "gh workflow run deploy.yml -f backend_digest=latest -f frontend_digest=latest",
    outcomes: {
      "secrets.yml": "pass",
      "sca.yml": "pass",
      "container-security.yml": "pass",
      "deploy.yml": "block",
    },
    detail: {
      "secrets.yml": "Not affected.",
      "sca.yml": "Not affected.",
      "container-security.yml": "Previously passed on main.",
      "deploy.yml": "Fails ^sha256:[0-9a-f]{64}$ digest validation in staging.",
    },
  },
];

export const HYGIENE_ITEMS = [
  {
    label: "Image pinning",
    value: "sha256 digest only",
    note: "No mutable :latest deploys",
  },
  {
    label: "Registry / deploy auth",
    value: "Keyless OIDC",
    note: "No static deploy keys",
  },
  {
    label: "Secrets handling",
    value: ".env gitignored",
    note: "Fail-closed DJANGO_SECRET_KEY",
  },
  {
    label: "Frontend audit state",
    value: "0 prod HIGH/CRITICAL",
    note: "next@15.5.31 + postcss 8.5.35",
  },
] as const;
