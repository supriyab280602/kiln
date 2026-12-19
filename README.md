# kiln

Secure Software Delivery Pipeline baseline: Django REST Framework + Next.js (Tailwind CSS).

## Pipeline Stages
1. **Baseline**: Minimal `backend/` (DRF `/api/health/`) + `frontend/` (Next.js App Router), `.env.example`, `.gitignore`.
2. **Container Hardening**: Multi-stage non-root Dockerfiles (`appuser` / `nextjs`, UID `10001`), `.dockerignore`, `docker-compose.yml`.
3. **Secret Hygiene**: `.gitleaks.toml`, `.pre-commit-config.yaml`, `.github/workflows/secrets.yml`.
4. **Dependency Scanning (SCA)**: `.trivyignore`, `.github/workflows/sca.yml` (`trivy-fs`, `npm audit`, `pip-audit`).
5. **Container Scan & Signing**: `.github/workflows/container-security.yml` (build, Trivy image scan, CycloneDX SBOM, Cosign OIDC sign on `main`).
6. **Deploy Gate**: `.github/workflows/deploy.yml` (`staging` auto-run, `production` manual approval, digest validation, Cosign verify, release manifest).

## Local Run (PowerShell)
```powershell
# Backend
cd backend; python -m venv venv; .\venv\Scripts\Activate.ps1; pip install -r requirements.txt
$env:DJANGO_SECRET_KEY = "replace-with-random-key"; $env:DJANGO_DEBUG = "True"; $env:ALLOWED_HOSTS = "localhost,127.0.0.1"
python manage.py runserver

# Frontend
cd frontend; npm install
$env:NEXT_PUBLIC_API_URL = "http://localhost:8000"; npm run dev
```

## GitHub Setup (Required Before First Live Run)
- **Environments**: Create `staging` (no reviewers) and `production` (add required reviewers).
- **Permissions**: Enable workflow read/write for GHCR packages (`packages: write` in `container-security.yml`) and OIDC (`id-token: write` is already scoped per job).
- **Branch Protection**: Protect `main` and require `Gitleaks`, `Trivy Filesystem Scan`, `npm audit (frontend)`, `pip-audit (backend)`, and `Build, Scan & SBOM` checks.

## Demo Runbook (Red PR vs. Green PR)
- **Red PR (blocked)**: Open a PR keeping `next@15.3.4` (triggers `npm-audit` & `trivy-fs` HIGH/CRITICAL failures) or containing a synthetic secret pattern (`gitleaks` blocks merge). `push-and-sign` and `deploy` never run.
- **Green PR (promoted)**: Upgrade `next` (`>=15.5.31`), remove any test secret, re-run checks → merge to `main` → `container-security.yml` pushes & signs `@sha256:...` digests → dispatch `Deploy Gate` with both immutable digests → auto-deploys `staging` → approve `production` gate in GitHub UI.
