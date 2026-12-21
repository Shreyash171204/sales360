import { connection } from "next/server";
import { dispatch } from "@/lib/api/dispatch";
import { json } from "@/lib/api/http";

async function respond(method: string, request: Request, context: { params: Promise<{ path?: string[] }> }) {
  await connection();
  try {
    const { path = [] } = await context.params;
    return await dispatch(method, path, request);
  } catch (error) {
    console.error(error);
    return json({ error: "The request could not be completed." }, 500);
  }
}

export function GET(request: Request, context: { params: Promise<{ path?: string[] }> }) {
  return respond("GET", request, context);
}

export function POST(request: Request, context: { params: Promise<{ path?: string[] }> }) {
  return respond("POST", request, context);
}

export function PATCH(request: Request, context: { params: Promise<{ path?: string[] }> }) {
  return respond("PATCH", request, context);
}
