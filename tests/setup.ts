import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

process.env.AUTH_SECRET = "test-secret-for-vitest-at-least-32-characters";

if (typeof window !== "undefined") {
  window.scrollTo = vi.fn();
}
