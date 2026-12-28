import { NextRequest, NextResponse } from "next/server";
import { handleInboundLeadRequest } from "@/backend/inbound";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const res = await handleInboundLeadRequest(body);
    return NextResponse.json(res.json, { status: res.status });
  } catch (err) {
    console.error("[POST /api/leads/inbound] error:", err);
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}
