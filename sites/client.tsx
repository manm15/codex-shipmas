import { createRoot } from "react-dom/client";
import AuditExperience from "@/components/AuditExperience";
import "@/app/globals.css";

function profileTarget(location: Location) {
  const match = /^\/u\/([^/]+)\/?$/.exec(location.pathname);
  if (!match) return undefined;

  let username;
  try {
    username = decodeURIComponent(match[1]);
  } catch {
    return undefined;
  }

  const repos = new URLSearchParams(location.search).getAll("repo");
  return repos.length === 1 && repos[0] ? `${username}/${repos[0]}` : username;
}

const target = profileTarget(window.location);
if (target) document.title = `${target}'s North Pole Git audit`;
createRoot(document.getElementById("root")!).render(<AuditExperience initialTarget={target} />);
