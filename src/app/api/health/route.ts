export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    {
      ok: true,
      hasServerOpenAiKey: !!process.env.OPENAI_API_KEY?.trim(),
      hasGithubToken: !!process.env.GITHUB_TOKEN?.trim(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
