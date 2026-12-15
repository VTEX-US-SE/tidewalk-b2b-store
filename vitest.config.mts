import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // `server-only` throws outside the react-server condition; tests run server code directly.
      "server-only": fileURLToPath(new URL("./lib/test/server-only-stub.ts", import.meta.url)),
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    include: ["lib/**/*.test.ts"],
    environment: "node",
    // Process the GraphQL stack through Vite so everything shares ONE `graphql`
    // module instance (graphql@16 ships CJS + ESM builds without an exports map).
    server: { deps: { inline: [/@faststore\/api/, /@graphql-tools\//, /graphql-yoga/] } },
  },
});
