import type { MiddlewareHandler } from "astro";

const API_BACKEND = process.env.API_BACKEND ?? "http://localhost:4000";

export const onRequest: MiddlewareHandler = async (context, next) => {
  const { pathname } = context.url;

  if (!pathname.startsWith("/api/")) return next();

  const target = `${API_BACKEND}${pathname}${context.url.search}`;
  const headers = new Headers(context.request.headers);
  headers.delete("host");

  const res = await fetch(target, {
    method: context.request.method,
    headers,
    body:
      context.request.method !== "GET" && context.request.method !== "HEAD"
        ? context.request.body
        : undefined,
    // @ts-ignore — duplex required for streaming request bodies in Node
    duplex: "half",
    redirect: "manual",
  });

  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers,
  });
};
