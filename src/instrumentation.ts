export async function register() {
  // The positive runtime check lets Next drop the Node-only import from the edge bundle.
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./instrumentation-node");
}
