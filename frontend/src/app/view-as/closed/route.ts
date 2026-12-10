import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Shown on the view address when there is nothing to show: the view ended or lapsed, or (`?r=incomplete`) the account has not
 * finished registering, so its owner would be sent to a sign-up step the view never shows. Static text; nothing needs a session.
 */
export function GET(request: NextRequest) {
  const incomplete = request.nextUrl.searchParams.get("r") === "incomplete";
  const title = incomplete ? "Account not ready to view" : "View ended";
  const text = incomplete
    ? "This account has not finished registering, so there is no profile to show yet. You can close this tab."
    : "This read-only view has ended. You can close this tab.";
  return new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>` +
      `<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:Canvas;color:CanvasText}main{text-align:center;padding:2rem}</style></head>` +
      `<body><main><h1>${title}</h1><p>${text}</p></main></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } },
  );
}
