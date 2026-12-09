import { NextResponse } from 'next/server';
import { generateFairnessAudit } from '@/mock/generators';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const backendHost = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);

    const response = await fetch(`${backendHost}/api/audit/fairness`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
      signal: controller.signal,
    }).catch(() => null);

    clearTimeout(timeoutId);

    if (response && response.ok) {
      const data = await response.json();
      return NextResponse.json(data);
    }
  } catch {
    // fallback
  }

  // Fallback to rich benchmark dataset
  const fallbackData = generateFairnessAudit();
  return NextResponse.json(fallbackData);
}

export async function POST(req: Request) {
  try {
    const backendHost = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    const body = await req.json().catch(() => ({}));
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);

    const response = await fetch(`${backendHost}/api/audit/fairness`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    }).catch(() => null);

    clearTimeout(timeoutId);

    if (response && response.ok) {
      const data = await response.json();
      return NextResponse.json(data);
    }
  } catch {
    // fallback
  }

  const fallbackData = generateFairnessAudit();
  return NextResponse.json(fallbackData);
}
