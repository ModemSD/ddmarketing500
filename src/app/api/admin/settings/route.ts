import { NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ total_budget_rub: 0, tranche_amount_rub: 300000, eur_rate_rub: 100 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('dashboard_settings')
      .select('key, value')
      .in('key', ['total_budget_rub', 'tranche_amount_rub', 'eur_rate_rub']);

    if (error) {
      return NextResponse.json({
        total_budget_rub: 0,
        tranche_amount_rub: 300000,
        eur_rate_rub: 100,
        error: error.message,
      });
    }

    const map: Record<string, string> = {};
    for (const row of data || []) {
      map[row.key] = row.value;
    }

    return NextResponse.json({
      total_budget_rub: map.total_budget_rub ? Number(map.total_budget_rub) || 0 : 0,
      tranche_amount_rub: map.tranche_amount_rub ? Number(map.tranche_amount_rub) || 300000 : 300000,
      eur_rate_rub: map.eur_rate_rub ? Number(map.eur_rate_rub) || 100 : 100,
    });
  } catch (err) {
    return NextResponse.json({
      total_budget_rub: 0,
      tranche_amount_rub: 300000,
      eur_rate_rub: 100,
      error: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
  }

  try {
    const body = await req.json();
    const upserts: { key: string; value: string; updated_at: string }[] = [];
    const nowIso = new Date().toISOString();

    if (body?.total_budget_rub !== undefined) {
      const val = Number(body.total_budget_rub);
      if (!Number.isFinite(val) || val < 0) {
        return NextResponse.json({ error: 'Некорректная сумма бюджета' }, { status: 400 });
      }
      upserts.push({ key: 'total_budget_rub', value: String(Math.round(val)), updated_at: nowIso });
    }

    if (body?.tranche_amount_rub !== undefined) {
      const val = Number(body.tranche_amount_rub);
      if (!Number.isFinite(val) || val < 0) {
        return NextResponse.json({ error: 'Некорректная сумма транша' }, { status: 400 });
      }
      upserts.push({ key: 'tranche_amount_rub', value: String(Math.round(val)), updated_at: nowIso });
    }

    if (body?.eur_rate_rub !== undefined) {
      const val = Number(body.eur_rate_rub);
      if (!Number.isFinite(val) || val <= 0) {
        return NextResponse.json({ error: 'Некорректный курс евро' }, { status: 400 });
      }
      upserts.push({ key: 'eur_rate_rub', value: String(val), updated_at: nowIso });
    }

    if (upserts.length === 0) {
      return NextResponse.json({ error: 'Нет данных для обновления' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from('dashboard_settings')
      .upsert(upserts, { onConflict: 'key' });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const result: Record<string, number> = {};
    for (const u of upserts) result[u.key] = Number(u.value);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
