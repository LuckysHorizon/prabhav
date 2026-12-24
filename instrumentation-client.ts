import { initBotId } from "botid/client/core";

// Vercel's invisible bot check. The server checks its answer in lib/gate.ts. Its script exists only on Vercel.
if (process.env.ON_VERCEL) initBotId({ protect: [{ path: "/api/*", method: "POST" }] });
