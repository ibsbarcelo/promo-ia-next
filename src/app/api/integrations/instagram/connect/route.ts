import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));
  const appId = process.env.META_APP_ID;
  const configId = process.env.META_INSTAGRAM_CONFIG_ID;
  const redirectUri = process.env.META_INSTAGRAM_REDIRECT_URI;
  if (!appId || !configId || !redirectUri) return NextResponse.redirect(new URL("/settings?instagram=not_configured", request.url));
  const state = randomBytes(32).toString("hex");
  const jar = await cookies();
  jar.set("ig_oauth_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  jar.set("ig_oauth_user", createHash("sha256").update(user.id).digest("hex"), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  const url = new URL("https://www.facebook.com/dialog/oauth");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("config_id", configId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", state);
  url.searchParams.set("override_default_response_type", "true");
  url.searchParams.set("prompt", "login");
  return NextResponse.redirect(url);
}