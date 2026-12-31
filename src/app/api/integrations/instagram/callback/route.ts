import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createCipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
function encrypt(value: string) {
  const key = createHash("sha256").update(process.env.AUTH_SECRET!).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}
export async function GET(request: NextRequest) {
  const url = new URL("/settings", request.url);
  const jar = await cookies();
  const expectedState = jar.get("ig_oauth_state")?.value;
  const actualState = request.nextUrl.searchParams.get("state");
  const user = await getCurrentUser();
  const clear = () => {
    jar.set("ig_oauth_state", "", { path: "/", maxAge: 0 });
    jar.set("ig_oauth_user", "", { path: "/", maxAge: 0 });
  };
  const expectedUser = jar.get("ig_oauth_user")?.value;
  const actualUser = user ? createHash("sha256").update(user.id).digest("hex") : "";
  const userMatches = Boolean(expectedUser && actualUser && expectedUser.length === actualUser.length && timingSafeEqual(Buffer.from(expectedUser), Buffer.from(actualUser)));
  if (!user || !expectedState || !actualState || expectedState !== actualState || !userMatches) {
    clear(); url.searchParams.set("instagram", "state_error"); return NextResponse.redirect(url);
  }
  const code = request.nextUrl.searchParams.get("code");
  const error = request.nextUrl.searchParams.get("error_description") || request.nextUrl.searchParams.get("error");
  if (!code || error) { clear(); url.searchParams.set("instagram", "cancelled"); return NextResponse.redirect(url); }
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  const redirectUri = process.env.META_INSTAGRAM_REDIRECT_URI;
  if (!appId || !appSecret || !redirectUri || !process.env.AUTH_SECRET) {
    clear(); url.searchParams.set("instagram", "not_configured"); return NextResponse.redirect(url);
  }
  try {
    const tokenUrl = new URL("https://graph.facebook.com/v27.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", appId);
    tokenUrl.searchParams.set("client_secret", appSecret);
    tokenUrl.searchParams.set("redirect_uri", redirectUri);
    tokenUrl.searchParams.set("code", code);
    const tokenResponse = await fetch(tokenUrl, { cache: "no-store" });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || typeof tokenData.access_token !== "string") throw new Error("TOKEN_EXCHANGE_FAILED");
    const accountsUrl = new URL("https://graph.facebook.com/v27.0/me/assigned_instagram_accounts");
    accountsUrl.searchParams.set("fields", "id,username");
    accountsUrl.searchParams.set("access_token", tokenData.access_token);
    const accountResponse = await fetch(accountsUrl, { cache: "no-store" });
    const accountData = await accountResponse.json();
    if (!accountResponse.ok) throw new Error("ACCOUNT_LOOKUP_FAILED");
    const account = Array.isArray(accountData.data) ? accountData.data[0] : null;
    await prisma.instagramConnection.upsert({
      where: { userId: user.id },
      create: { userId: user.id, encryptedAccessToken: encrypt(tokenData.access_token), instagramAccountId: account?.id ? String(account.id) : null, username: account?.username ? String(account.username) : null },
      update: { encryptedAccessToken: encrypt(tokenData.access_token), instagramAccountId: account?.id ? String(account.id) : null, username: account?.username ? String(account.username) : null }
    });
    clear(); url.searchParams.set("instagram", "connected"); return NextResponse.redirect(url);
  } catch {
    clear(); url.searchParams.set("instagram", "error"); return NextResponse.redirect(url);
  }
}