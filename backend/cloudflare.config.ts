import { defineConfig, bindings, triggers } from "cf/config";

// Existing production resources. Secret values must be managed in Cloudflare, not source.
export default defineConfig({
  worker: {
    name: "clere-wynn",
    entrypoint: "./src/index.js",
    compatibilityDate: "2026-12-27",
    domains: ["wynn.clere.org"],
    triggers: [triggers.scheduled({ schedule: "*/5 * * * *" })],
    observability: {
      enabled: true,
      logs: { enabled: true, invocationLogs: true, headSamplingRate: 1 },
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
    env: {
      DB: bindings.d1({ id: "70cadb79-a5de-4caa-a5c8-2b905128f0ed", name: "clere-wynn" }),
      GUILD_LABEL: bindings.text("Jasmine Dragon"),
      STATS_PUBLIC: bindings.text("true"),
      ADMIN_TOKEN: bindings.secret(),
      VIEWER_TOKEN: bindings.secret(),
      DISCORD_WEBHOOK_URL: bindings.secret(),
    },
  },
});
