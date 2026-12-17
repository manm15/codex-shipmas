import type { Metadata } from "next";
import AuditExperience from "@/components/AuditExperience";
import { headers } from "next/headers";

type ProfilePageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ repo?: string | string[] }>;
};

export async function generateMetadata({ params, searchParams }: ProfilePageProps): Promise<Metadata> {
  const [{ username }, { repo }, requestHeaders] = await Promise.all([params, searchParams, headers()]);
  const target = typeof repo === "string" && repo ? `${username}/${repo}` : username;
  const host = requestHeaders.get("host") || "localhost:3000";
  const origin = process.env.NEXT_PUBLIC_SHIPMAS_URL || `${requestHeaders.get("x-forwarded-proto") || "http"}://${host}`;
  const image = new URL(`/api/social-card?${new URLSearchParams({ target })}`, origin).href;
  const title = `${target}'s North Pole Git audit`;
  const description = "See the GitHub naughty or nice breakdown on Shipmas.";
  return { title, description, openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [image] } };
}

export default async function Profile({ params, searchParams }: ProfilePageProps) {
  const [{ username }, { repo }] = await Promise.all([params, searchParams]);
  const target = typeof repo === "string" && repo ? `${username}/${repo}` : username;
  return <AuditExperience initialTarget={target} />;
}
