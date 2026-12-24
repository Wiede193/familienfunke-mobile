// Import the real module graph. Capture Deno.serve registrations without
// opening a listener or invoking a handler, model, or database.
Deno.test("all Edge entrypoints load with the frozen dependency graph", async () => {
  const functions = new URL("../", import.meta.url);
  const original = Object.getOwnPropertyDescriptor(Deno, "serve")!;
  let registered = 0;
  Object.defineProperty(Deno, "serve", {configurable: true, value(handler: unknown) {
    if (typeof handler !== "function") throw Error("missing handler");
    registered++;
  }});
  try {
    for await (const entry of Deno.readDir(functions)) {
      if (!entry.isDirectory || entry.name.startsWith("_")) continue;
      const before = registered;
      const module = await import(new URL(entry.name + "/index.ts", functions).href);
      if (registered === before && typeof module.default?.fetch !== "function") {
        throw Error("missing fetch handler: " + entry.name);
      }
    }
  } finally {
    Object.defineProperty(Deno, "serve", original);
  }
});
