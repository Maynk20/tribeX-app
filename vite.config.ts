import type {} from "nitro/vite";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const isCapacitorBuild = process.env.CAPACITOR_BUILD === "true";

export default defineConfig({
  nitro: isCapacitorBuild ? false : undefined,
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    base: isCapacitorBuild ? "./" : "/",
    ...(isCapacitorBuild ? {} : { nitro: { renderer: false } }),
    server: {
      open: false,
    },
    define: {
      "import.meta.env.VITE_ONESIGNAL_APP_ID": JSON.stringify(
        process.env.ONESIGNAL_APP_ID ?? process.env.VITE_ONESIGNAL_APP_ID ?? "",
      ),
    },
  },
});

