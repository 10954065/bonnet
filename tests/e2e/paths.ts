import path from "node:path";

/** Files the e2e setup writes for the tests (inside the git-ignored test-results folder). */
export const E2E_STATE_DIR = path.resolve("test-results", ".e2e-state");
export const E2E_ADMIN_FILE = path.join(E2E_STATE_DIR, "admin.json");
export const E2E_MODEL_FILE = path.join(E2E_STATE_DIR, "reference-bonnet.glb");
export const E2E_ADMIN_EMAIL = "e2e-admin@example.com";
