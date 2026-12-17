import { execFile } from "node:child_process";

// Opt-in for a loopback rehearsal only. The CLI manages its own login.
// The only caller constructs validated API paths; no shell or user flags.
export function localGithubEnabled() {
  return (
    process.env.SHIPMAS_LOCAL_GH === "1" &&
    !process.env.VERCEL &&
    !process.env.GITHUB_TOKEN
  );
}

let running = 0;
export function localGithub(path: string, timeout: number): Promise<unknown> {
  if (!/^\/(users|repos|search)\//.test(path) || running >= 8)
    return Promise.resolve(null);
  running++;
  return new Promise((resolve) => {
    execFile(
      "gh",
      ["api", "--hostname", "github.com", "--method", "GET", path],
      { timeout, maxBuffer: 2 * 1024 * 1024, encoding: "utf8" },
      (error, stdout) => {
        running--;
        if (error) return resolve(null);
        try {
          resolve(JSON.parse(stdout));
        } catch {
          resolve(null);
        }
      },
    );
  });
}
