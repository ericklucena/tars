import { spawn } from "node:child_process";

/**
 * Hands a file to the OS opener (default app), detached. Resolves true once the opener has
 * started, false when it cannot be started. Never throws: opening is a courtesy.
 */
export function openFile(file: string): Promise<boolean> {
  const [cmd, args]: [string, string[]] =
    process.platform === "darwin"
      ? ["open", [file]]
      : process.platform === "win32"
        ? ["cmd", ["/c", "start", "", file]]
        : ["xdg-open", [file]];
  return new Promise((done) => {
    try {
      const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
      child.once("error", () => done(false));
      child.once("spawn", () => {
        child.unref();
        done(true);
      });
    } catch {
      done(false);
    }
  });
}
