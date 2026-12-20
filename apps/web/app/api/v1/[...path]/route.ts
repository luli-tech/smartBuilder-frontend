import { NextRequest, NextResponse } from 'next/server'

const backendURL = process.env.SMARTBUILDER_API_URL ?? 'http://127.0.0.1:8080'

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params
  const target = new URL(`/api/v1/${path.join('/')}`, backendURL)
  target.search = request.nextUrl.search

  const headers = new Headers(request.headers)
  headers.delete('host')
  headers.delete('content-length')
  headers.delete('accept-encoding')

  try {
    const response = await fetch(target, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer(),
      cache: 'no-store',
      redirect: 'manual',
    })
    const responseHeaders = new Headers(response.headers)
    responseHeaders.delete('content-encoding')
    responseHeaders.delete('content-length')
    return new NextResponse(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    })
  } catch {
    return NextResponse.json(
      { error: { code: 'backend_unavailable', message: 'The SmartBuilder API is unavailable. Start the Go backend and try again.' } },
      { status: 502 },
    )
  }
}

export const dynamic = 'force-dynamic'
export const GET = proxy
export const POST = proxy
export const PUT = proxy
export const PATCH = proxy
export const DELETE = proxy
