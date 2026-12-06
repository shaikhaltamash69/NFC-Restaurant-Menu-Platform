export function buildInviteLink(
  siteUrl: string,
  token: string,
  appUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL
): string {
  const site = new URL(siteUrl);
  const isLocal = site.hostname === "localhost" || site.hostname === "127.0.0.1";
  if (isLocal || appUrl?.startsWith("http://")) site.protocol = "http:";
  else site.protocol = "https:";
  return `${site.origin}/signup?invite=${encodeURIComponent(token)}`;
}
