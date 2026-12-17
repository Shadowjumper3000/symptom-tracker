import { NextRequest } from "next/server";
import { expect, it } from "vitest";
import { middleware } from "@/middleware";

it("redirects anonymous users and sets security headers", () => {
  const anon = middleware(new NextRequest("http://x.test/"));
  expect(anon.status).toBe(307);
  expect(anon.headers.get("location")).toContain("/login");
  const res = middleware(new NextRequest("http://x.test/login"));
  for (const h of ["content-security-policy", "strict-transport-security", "x-frame-options", "referrer-policy", "x-content-type-options"])
    expect(res.headers.get(h), h).toBeTruthy();
  expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
});

it("serves PWA files without a session", () => {
  for (const p of ["/manifest.webmanifest", "/sw.js", "/offline.html", "/icons/icon-192.png"])
    expect(middleware(new NextRequest("http://x.test" + p)).status, p).toBe(200);
});
