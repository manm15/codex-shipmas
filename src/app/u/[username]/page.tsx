import AuditExperience from "@/components/AuditExperience";

type ProfilePageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ repo?: string | string[] }>;
};

export default async function Profile({ params, searchParams }: ProfilePageProps) {
  const [{ username }, { repo }] = await Promise.all([params, searchParams]);
  const target = typeof repo === "string" && repo ? `${username}/${repo}` : username;
  return <AuditExperience initialTarget={target} />;
}
