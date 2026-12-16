'use client';

import React, { useEffect, useState } from 'react';
import { formatDateRu, formatShortDateRu } from '@/lib/dateFormat';
import { HelpCircle, ArrowRight, ChevronDown, ChevronRight, ExternalLink, Columns, Plus, Trash2, X, Search } from 'lucide-react';
import { STARTUP_TAXONOMY } from '@/lib/startup-taxonomy';
import { CustomUnitColumn, UNIT_FORMULA_VARS, evalUnitFormula, validateUnitFormula } from '@/lib/unitFormula';

interface ProductDay {
  date: string;
  dau: number;
  llm_requests: number;
  tool_requests: number;
  new_users: number;
  total_users?: number;
  retained_d1?: number | null;
  retained_d3?: number | null;
  retained_d7?: number | null;
  retained_d14?: number | null;
  new_ai_dau?: number | null;
  new_ai_users?: number | null;
  new_llm_requests?: number | null;
}

interface StartupProduct {
  id: string;
  name: string;
  days: ProductDay[];
}

interface MarketingRow {
  startup_id: string;
  date: string;
  source: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  installs: number;
  bot_starts: number;
  sessions: number;
}

function InfoTip({ text }: { text: string }) {
  return (
    <div className="group relative inline-flex items-center">
      <HelpCircle className="h-3.5 w-3.5 cursor-help text-slate-400 hover:text-slate-600" />
      <div className="pointer-events-none absolute left-0 top-5 z-30 hidden w-72 rounded-lg bg-slate-900 p-2.5 text-[11px] font-normal leading-relaxed text-white shadow-lg group-hover:block">
        {text}
      </div>
    </div>
  );
}

export function MarketingProductOverview({
  dateFrom: propDateFrom,
  dateTo: propDateTo,
}: {
  dateFrom?: string;
  dateTo?: string;
} = {}) {
  const getYesterdayMsk = () => {
    const d = new Date(Date.now() + 3 * 3600 * 1000);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  };

  const dateFrom = propDateFrom || '2026-11-05';
  const dateTo = propDateTo || getYesterdayMsk();
  const [prodStartups, setProdStartups] = useState<StartupProduct[]>([]);
  const [mktRows, setMktRows] = useState<MarketingRow[]>([]);
  const [solutionUrlsMap, setSolutionUrlsMap] = useState<Record<string, string[]>>({});
  const [tranchesMap, setTranchesMap] = useState<Record<string, number>>({});
  const [seedingsMap, setSeedingsMap] = useState<Record<string, number>>({});
  const [ownMarketingMap, setOwnMarketingMap] = useState<
    Record<
      string,
      {
        spend_rub: number;
        channels: { channel: string; period: string; budget_rub: number; result: string; will_continue: string }[];
      }
    >
  >({});
  const [trancheAmountRub, setTrancheAmountRub] = useState<number>(300000);
  const [techAuditMap, setTechAuditMap] = useState<
    Record<
      string,
      {
        dau_status: string;
        dau_comment: string;
        tool_calls_status: string;
        tool_calls_comment: string;
        new_users_status: string;
        new_users_comment: string;
      }
    >
  >({});
  const [openUrlMenuId, setOpenUrlMenuId] = useState<string | null>(null);
  const [spendChannelFilter, setSpendChannelFilter] = useState<'all' | 'yandex_direct' | 'vk_ads' | 'tg_ads'>('all');
  const [includeOwnMarketing, setIncludeOwnMarketing] = useState(true);
  const [hiddenUnitCols, setHiddenUnitCols] = useState<Record<string, boolean>>({});
  const [isColsMenuOpen, setIsColsMenuOpen] = useState(false);
  const [customUnitCols, setCustomUnitCols] = useState<CustomUnitColumn[]>([]);
  const [isAddColOpen, setIsAddColOpen] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColFormula, setNewColFormula] = useState('');
  const [formulaError, setFormulaError] = useState<string | null>(null);
  const [unitSearch, setUnitSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const savedHidden = localStorage.getItem('d500_unit_hidden_cols');
      if (savedHidden) setHiddenUnitCols(JSON.parse(savedHidden));
      const savedCustom = localStorage.getItem('d500_unit_custom_cols');
      if (savedCustom) setCustomUnitCols(JSON.parse(savedCustom));
    } catch {
      // ignore
    }
  }, []);

  const toggleUnitCol = (colKey: string) => {
    setHiddenUnitCols((prev) => {
      const next = { ...prev, [colKey]: !prev[colKey] };
      try {
        localStorage.setItem('d500_unit_hidden_cols', JSON.stringify(next));
      } catch { }
      return next;
    });
  };

  const handleAddCustomCol = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    const err = validateUnitFormula(newColFormula);
    if (err) {
      setFormulaError(err);
      return;
    }
    const next: CustomUnitColumn[] = [
      ...customUnitCols,
      { id: `custom_${Date.now()}`, name: newColName.trim(), formula: newColFormula.trim() },
    ];
    setCustomUnitCols(next);
    try {
      localStorage.setItem('d500_unit_custom_cols', JSON.stringify(next));
    } catch { }
    setNewColName('');
    setNewColFormula('');
    setFormulaError(null);
    setIsAddColOpen(false);
  };

  const handleDeleteCustomCol = (id: string) => {
    const next = customUnitCols.filter((c) => c.id !== id);
    setCustomUnitCols(next);
    try {
      localStorage.setItem('d500_unit_custom_cols', JSON.stringify(next));
    } catch { }
  };
  const [sortBy, setSortBy] = useState<'spend' | 'cac' | 'new_users' | 'total_users' | 'dau' | 'avg_dau_7' | 'avg_dau_14' | 'max_dau' | 'depth' | 'avg_daily_depth' | 'cost_dau' | 'new_ai_dau' | 'new_ai_users' | 'new_llm_requests' | 'cac_new' | 'depth_new' | 'depth_new_tools' | 'avg_daily_depth_new' | 'avg_daily_depth_new_tools' | 'depth_contest' | 'avg_daily_depth_contest' | 'depth_all_ai' | 'avg_daily_depth_all_ai'>('spend');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [showAllSpendBars, setShowAllSpendBars] = useState(false);
  const [taxonomyTab, setTaxonomyTab] = useState<'domain' | 'format' | 'hypothesis'>('domain');
  const [expandedTax, setExpandedTax] = useState<Record<string, boolean>>({});
  const [detailStartup, setDetailStartup] = useState<{ id: string; name: string } | null>(null);
  const [techAuditModal, setTechAuditModal] = useState<{ id: string; name: string } | null>(null);
  const [taHover, setTaHover] = useState<{ x: number; y: number; dau: string; tc: string; nu: string } | null>(null);
  const [ownMktHover, setOwnMktHover] = useState<{ x: number; y: number; id: string; programSpend: number } | null>(null);
  const [colHover, setColHover] = useState<{ x: number; y: number; title: string; desc: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch(`/api/admin/product-metrics?date_from=${dateFrom}&date_to=${dateTo}`, { cache: 'no-store' }).then((r) =>
        r.json()
      ),
      fetch(`/api/admin/marketing-metrics?date_from=${dateFrom}&date_to=${dateTo}`, { cache: 'no-store' }).then((r) =>
        r.json()
      ),
      fetch('/api/admin/startups', { cache: 'no-store' })
        .then((r) => r.json())
        .catch(() => ({ startups: [] })),
      fetch('/api/admin/tech-audit', { cache: 'no-store' })
        .then((r) => r.json())
        .catch(() => ({ rows: [] })),
      fetch('/api/admin/settings', { cache: 'no-store' })
        .then((r) => r.json())
        .catch(() => ({ tranche_amount_rub: 300000 })),
    ])
      .then(([pData, mData, sData, taData, settingsData]) => {
        if (cancelled) return;
        setProdStartups(pData.startups || []);
        setMktRows(mData.metrics || []);
        const urlMap: Record<string, string[]> = {};
        const trMap: Record<string, number> = {};
        const sdMap: Record<string, number> = {};
        const ownMap: Record<
          string,
          {
            spend_rub: number;
            channels: { channel: string; period: string; budget_rub: number; result: string; will_continue: string }[];
          }
        > = {};
        for (const s of sData?.startups || []) {
          if (Array.isArray(s.solution_urls) && s.solution_urls.length > 0) {
            urlMap[s.id] = s.solution_urls;
          }
          if (typeof s.approved_tranches === 'number' && s.approved_tranches > 0) {
            trMap[s.id] = s.approved_tranches;
          }
          if (typeof s.program_seedings_rub === 'number' && s.program_seedings_rub > 0) {
            sdMap[s.id] = s.program_seedings_rub;
          }
          const ownChannels = Array.isArray(s.own_marketing_channels) ? s.own_marketing_channels : [];
          const ownSpend = Number(s.own_marketing_spend_rub) || 0;
          if (ownSpend > 0 || ownChannels.length > 0) {
            ownMap[s.id] = { spend_rub: ownSpend, channels: ownChannels };
          }
        }
        setSolutionUrlsMap(urlMap);
        setTranchesMap(trMap);
        setSeedingsMap(sdMap);
        setOwnMarketingMap(ownMap);
        if (settingsData?.tranche_amount_rub) {
          setTrancheAmountRub(Number(settingsData.tranche_amount_rub) || 300000);
        }
        const taMap: Record<
          string,
          {
            dau_status: string;
            dau_comment: string;
            tool_calls_status: string;
            tool_calls_comment: string;
            new_users_status: string;
            new_users_comment: string;
          }
        > = {};
        for (const row of taData?.rows || []) {
          taMap[row.startup_id] = {
            dau_status: row.dau_status || '',
            dau_comment: row.dau_comment || '',
            tool_calls_status: row.tool_calls_status || '',
            tool_calls_comment: row.tool_calls_comment || '',
            new_users_status: row.new_users_status || '',
            new_users_comment: row.new_users_comment || '',
          };
        }
        setTechAuditMap(taMap);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dateFrom, dateTo]);

  // 1. Воронка портфеля
  const totalImpressions = mktRows.reduce((a, r) => a + (r.impressions || 0), 0);
  const totalClicks = mktRows.reduce((a, r) => a + (r.clicks || 0), 0);
  const totalConversions = mktRows.reduce((a, r) => a + (r.conversions || 0), 0);
  const totalInstalls = mktRows.reduce(
    (a, r) => a + (r.installs || 0) + (r.source === 'appmetrica' ? r.sessions || 0 : 0),
    0
  );
  const totalPaidInstalls = mktRows.reduce((a, r) => a + (r.installs || 0), 0);
  const totalNewUsers = prodStartups.reduce(
    (a, s) => a + (s.days || []).reduce((dAcc, d) => dAcc + d.new_users, 0),
    0
  );
  const totalSeedingsSpend = Object.values(seedingsMap).reduce((a, v) => a + (v || 0), 0);
  const totalOwnSpend = includeOwnMarketing
    ? Object.values(ownMarketingMap).reduce((a, v) => a + (v.spend_rub || 0), 0)
    : 0;
  const totalSpend = mktRows.reduce((a, r) => a + Number(r.spend || 0), 0) + totalSeedingsSpend + totalOwnSpend;

  // 2. Срез по каналам
  const channels = ['yandex_direct', 'vk_ads', 'tg_ads'] as const;
  const channelLabels: Record<string, string> = {
    yandex_direct: 'Яндекс Директ',
    vk_ads: 'VK Ads',
    tg_ads: 'TG Ads (Adstat)',
  };

  const channelStats = channels.map((ch) => {
    const rows = mktRows.filter((r) => r.source === ch);
    const spend = rows.reduce((a, r) => a + Number(r.spend || 0), 0);
    const clicks = rows.reduce((a, r) => a + (r.clicks || 0), 0);
    const conv = rows.reduce((a, r) => a + (r.conversions || 0), 0);
    const inst = rows.reduce((a, r) => a + (r.installs || 0), 0);
    const botStarts = rows.reduce((a, r) => a + (r.bot_starts || 0), 0);
    const spendWithConv = rows.filter((r) => (r.conversions || 0) > 0).reduce((a, r) => a + Number(r.spend || 0), 0);
    const spendWithInstalls = rows.filter((r) => (r.installs || 0) > 0).reduce((a, r) => a + Number(r.spend || 0), 0);
    const spendWithBotStarts = rows.filter((r) => (r.bot_starts || 0) > 0).reduce((a, r) => a + Number(r.spend || 0), 0);
    return {
      source: ch,
      label: channelLabels[ch],
      spend,
      share: totalSpend > 0 ? Math.round((spend / totalSpend) * 100) : 0,
      clicks,
      cpc: clicks > 0 ? (spend / clicks).toFixed(2) : '0',
      conv,
      cpa: conv > 0 ? Math.round(spendWithConv / conv) : 0,
      inst,
      cpi: inst > 0 ? Math.round(spendWithInstalls / inst) : 0,
      botStarts,
      cpaTg: botStarts > 0 ? Math.round(spendWithBotStarts / botStarts) : 0,
    };
  });

  // 3. Динамика по дням: Расход vs Новые юзеры
  const dailyMap: Record<string, { date: string; spend: number; newUsers: number }> = {};
  for (const r of mktRows) {
    if (spendChannelFilter !== 'all' && r.source !== spendChannelFilter) continue;
    if (!dailyMap[r.date]) dailyMap[r.date] = { date: r.date, spend: 0, newUsers: 0 };
    dailyMap[r.date].spend += Number(r.spend || 0);
  }
  for (const s of prodStartups) {
    for (const d of s.days || []) {
      if (!dailyMap[d.date]) dailyMap[d.date] = { date: d.date, spend: 0, newUsers: 0 };
      dailyMap[d.date].newUsers += d.new_users;
    }
  }
  const dailySeries = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));
  const maxSpendDay = Math.max(1, ...dailySeries.map((d) => d.spend));
  const maxNewDay = Math.max(1, ...dailySeries.map((d) => d.newUsers));

  // 4 & 5. Unit-экономика по каждому проекту
  const unitRows = prodStartups.map((s) => {
    const pDays = s.days || [];
    const sumDau = pDays.reduce((a, d) => a + d.dau, 0);
    const sumLlm = pDays.reduce((a, d) => a + d.llm_requests, 0);
    const sumToolReq = pDays.reduce((a, d) => a + d.tool_requests, 0);
    const sumTc = sumLlm + sumToolReq;
    const newUsers = pDays.reduce((a, d) => a + d.new_users, 0);
    const calcRet = (field: 'retained_d1' | 'retained_d3' | 'retained_d7' | 'retained_d14') => {
      let ret = 0, nw = 0;
      for (const d of pDays) {
        if (d[field] != null && d.new_users > 0) { ret += d[field]!; nw += d.new_users; }
      }
      return nw > 0 ? Math.round((ret / nw) * 1000) / 10 : 0;
    };

    const mForS = mktRows.filter((r) => r.startup_id === s.id);
    const programSpend = mForS.reduce((a, r) => a + Number(r.spend || 0), 0) + (seedingsMap[s.id] || 0);
    const ownSpend = includeOwnMarketing ? (ownMarketingMap[s.id]?.spend_rub || 0) : 0;
    const spend = programSpend + ownSpend;
    const installs = mForS.reduce(
      (a, r) => a + (r.installs || 0) + (r.source === 'appmetrica' ? r.sessions || 0 : 0),
      0
    );

    const sortedDays = [...pDays].sort((a, b) => b.date.localeCompare(a.date));
    let growthPct = 0;
    if (sortedDays.length >= 6) {
      const r3 = sortedDays.slice(0, 3).reduce((a, d) => a + d.dau, 0) / 3;
      const p3 = sortedDays.slice(3, 6).reduce((a, d) => a + d.dau, 0) / 3;
      growthPct = p3 > 0 ? Math.round(((r3 - p3) / p3) * 100) : 0;
    }

    return {
      id: s.id,
      name: s.name,
      spend,
      programSpend,
      ownSpend,
      newUsers,
      totalUsers: sortedDays[0]?.total_users || 0,
      cac: newUsers > 0 ? Math.round(spend / newUsers) : 0,
      installs,
      cpi: installs > 0 ? Math.round(spend / installs) : 0,
      sumDau,
      sumLlm,
      sumToolReq,
      sumTc,
      d1: calcRet('retained_d1'),
      d3: calcRet('retained_d3'),
      d7: calcRet('retained_d7'),
      d14: calcRet('retained_d14'),
      avgDau: pDays.length > 0 ? Math.round(sumDau / pDays.length) : 0,
      avgDau7: sortedDays.slice(0, 7).length > 0
        ? Math.round(sortedDays.slice(0, 7).reduce((a, d) => a + d.dau, 0) / sortedDays.slice(0, 7).length)
        : 0,
      avgDau14: sortedDays.slice(0, 14).length > 0
        ? Math.round(sortedDays.slice(0, 14).reduce((a, d) => a + d.dau, 0) / sortedDays.slice(0, 14).length)
        : 0,
      maxDau: pDays.length > 0 ? Math.max(...pDays.map((d) => d.dau)) : 0,
      depth: sumDau > 0 ? Number((sumTc / sumDau).toFixed(1)) : 0,
      avgDailyDepth:
        pDays.length > 0
          ? Number(
            (
              pDays.reduce(
                (a, d) => a + (d.dau > 0 ? (d.llm_requests + d.tool_requests) / d.dau : 0),
                0
              ) / pDays.length
            ).toFixed(1)
          )
          : 0,
      costPerDau: sumDau > 0 ? Math.round(spend / sumDau) : 0,
      avgNewAiDau: (() => {
        const valid = pDays.filter((d) => d.new_ai_dau != null);
        return valid.length > 0 ? Math.round(valid.reduce((a, d) => a + (d.new_ai_dau || 0), 0) / valid.length) : null;
      })(),
      sumNewAiUsers: (() => {
        const valid = pDays.filter((d) => d.new_ai_users != null);
        return valid.length > 0 ? valid.reduce((a, d) => a + (d.new_ai_users || 0), 0) : null;
      })(),
      sumNewLlm: (() => {
        const valid = pDays.filter((d) => d.new_llm_requests != null);
        return valid.length > 0 ? valid.reduce((a, d) => a + (d.new_llm_requests || 0), 0) : null;
      })(),
      cacNew: (() => {
        const valid = pDays.filter((d) => d.new_ai_users != null);
        const sum = valid.length > 0 ? valid.reduce((a, d) => a + (d.new_ai_users || 0), 0) : 0;
        return sum > 0 ? Math.round(spend / sum) : null;
      })(),
      depthNew: (() => {
        const valid = pDays.filter((d) => d.new_llm_requests != null && d.new_ai_dau != null);
        if (valid.length === 0) return null;
        const sLlm = valid.reduce((a, d) => a + (d.new_llm_requests || 0), 0);
        const sDau = valid.reduce((a, d) => a + (d.new_ai_dau || 0), 0);
        return sDau > 0 ? Number((sLlm / sDau).toFixed(1)) : null;
      })(),
      depthNewTools: (() => {
        const valid = pDays.filter((d) => d.new_llm_requests != null && d.new_ai_dau != null);
        if (valid.length === 0) return null;
        const sTc = valid.reduce((a, d) => a + (d.new_llm_requests || 0) + (d.tool_requests || 0), 0);
        const sDau = valid.reduce((a, d) => a + (d.new_ai_dau || 0), 0);
        return sDau > 0 ? Number((sTc / sDau).toFixed(1)) : null;
      })(),
      avgDailyDepthNew: (() => {
        const valid = pDays.filter((d) => d.new_llm_requests != null && d.new_ai_dau != null);
        if (valid.length === 0) return null;
        const sum = valid.reduce(
          (a, d) => a + ((d.new_ai_dau || 0) > 0 ? (d.new_llm_requests || 0) / (d.new_ai_dau || 1) : 0),
          0
        );
        return Number((sum / valid.length).toFixed(1));
      })(),
      avgDailyDepthNewTools: (() => {
        const valid = pDays.filter((d) => d.new_llm_requests != null && d.new_ai_dau != null);
        if (valid.length === 0) return null;
        const sum = valid.reduce(
          (a, d) =>
            a + ((d.new_ai_dau || 0) > 0 ? ((d.new_llm_requests || 0) + (d.tool_requests || 0)) / (d.new_ai_dau || 1) : 0),
          0
        );
        return Number((sum / valid.length).toFixed(1));
      })(),
      depthContest: (() => {
        const valid = pDays.filter((d) => d.new_llm_requests != null);
        if (valid.length === 0) return null;
        const sTc = valid.reduce((a, d) => a + (d.new_llm_requests || 0) + (d.tool_requests || 0), 0);
        const sDau = valid.reduce((a, d) => a + (d.dau || 0), 0);
        return sDau > 0 ? Number((sTc / sDau).toFixed(1)) : null;
      })(),
      avgDailyDepthContest: (() => {
        const valid = pDays.filter((d) => d.new_llm_requests != null);
        if (valid.length === 0) return null;
        const sum = valid.reduce(
          (a, d) => a + (d.dau > 0 ? ((d.new_llm_requests || 0) + (d.tool_requests || 0)) / d.dau : 0),
          0
        );
        return Number((sum / valid.length).toFixed(1));
      })(),
      depthAllAi: (() => {
        const valid = pDays.filter((d) => d.new_ai_dau != null);
        if (valid.length === 0) return null;
        const sTc = valid.reduce((a, d) => a + (d.llm_requests || 0) + (d.tool_requests || 0), 0);
        const sDau = valid.reduce((a, d) => a + (d.new_ai_dau || 0), 0);
        return sDau > 0 ? Number((sTc / sDau).toFixed(1)) : null;
      })(),
      avgDailyDepthAllAi: (() => {
        const valid = pDays.filter((d) => d.new_ai_dau != null);
        if (valid.length === 0) return null;
        const sum = valid.reduce(
          (a, d) =>
            a + ((d.new_ai_dau || 0) > 0 ? ((d.llm_requests || 0) + (d.tool_requests || 0)) / (d.new_ai_dau || 1) : 0),
          0
        );
        return Number((sum / valid.length).toFixed(1));
      })(),
      growthPct,
    };
  });

  // Матрица отбора кандидатов (есть расход, адекватный CAC > 0 и глубина >= 5)
  const candidates = unitRows
    .filter((r) => r.spend > 10000 && r.newUsers >= 100 && r.cac > 0 && r.depth >= 5)
    .sort((a, b) => a.cac - b.cac)
    .slice(0, 6);

  const sortedUnit = [...unitRows]
    .filter((r) => r.spend > 0 || r.sumDau > 0)
    .sort((a, b) => {
      const map: Record<typeof sortBy, number> = {
        spend: a.spend - b.spend,
        cac: a.cac - b.cac,
        new_users: a.newUsers - b.newUsers,
        total_users: a.totalUsers - b.totalUsers,
        dau: a.avgDau - b.avgDau,
        avg_dau_7: a.avgDau7 - b.avgDau7,
        avg_dau_14: a.avgDau14 - b.avgDau14,
        max_dau: a.maxDau - b.maxDau,
        depth: a.depth - b.depth,
        avg_daily_depth: a.avgDailyDepth - b.avgDailyDepth,
        new_ai_dau: (a.avgNewAiDau ?? -1) - (b.avgNewAiDau ?? -1),
        new_ai_users: (a.sumNewAiUsers ?? -1) - (b.sumNewAiUsers ?? -1),
        new_llm_requests: (a.sumNewLlm ?? -1) - (b.sumNewLlm ?? -1),
        cac_new: (a.cacNew ?? -1) - (b.cacNew ?? -1),
        depth_new: (a.depthNew ?? -1) - (b.depthNew ?? -1),
        depth_new_tools: (a.depthNewTools ?? -1) - (b.depthNewTools ?? -1),
        avg_daily_depth_new: (a.avgDailyDepthNew ?? -1) - (b.avgDailyDepthNew ?? -1),
        avg_daily_depth_new_tools: (a.avgDailyDepthNewTools ?? -1) - (b.avgDailyDepthNewTools ?? -1),
        depth_contest: (a.depthContest ?? -1) - (b.depthContest ?? -1),
        avg_daily_depth_contest: (a.avgDailyDepthContest ?? -1) - (b.avgDailyDepthContest ?? -1),
        depth_all_ai: (a.depthAllAi ?? -1) - (b.depthAllAi ?? -1),
        avg_daily_depth_all_ai: (a.avgDailyDepthAllAi ?? -1) - (b.avgDailyDepthAllAi ?? -1),
        cost_dau: a.costPerDau - b.costPerDau,
      };
      return sortDir === 'asc' ? map[sortBy] : -map[sortBy];
    });

  const handleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  // Расход по проектам (горизонтальный stacked bar: Директ, VK, TG)
  const projectSpendBars = prodStartups
    .map((s) => {
      const mForS = mktRows.filter((r) => r.startup_id === s.id);
      const direct = mForS.filter((r) => r.source === 'yandex_direct').reduce((a, r) => a + Number(r.spend || 0), 0);
      const vk = mForS.filter((r) => r.source === 'vk_ads').reduce((a, r) => a + Number(r.spend || 0), 0);
      const tg = mForS.filter((r) => r.source === 'tg_ads').reduce((a, r) => a + Number(r.spend || 0), 0);
      const seedings = seedingsMap[s.id] || 0;
      const total = direct + vk + tg + seedings;
      return { id: s.id, name: s.name, direct, vk, tg, seedings, total };
    })
    .filter((p) => p.total > 0)
    .sort((a, b) => b.total - a.total);
  const maxProjectSpend = Math.max(1, ...projectSpendBars.map((p) => p.total));

  // Реклама по неделям (Пн–Вс)
  const getWeekKey = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00Z');
    const day = d.getUTCDay() || 7; // 1..7
    const mon = new Date(d);
    mon.setUTCDate(d.getUTCDate() - day + 1);
    return mon.toISOString().slice(0, 10);
  };
  const weekMap: Record<
    string,
    {
      weekStart: string;
      days: Set<string>;
      direct: number;
      vk: number;
      tg: number;
      spend: number;
      impressions: number;
      clicks: number;
    }
  > = {};
  for (const r of mktRows) {
    if (!['yandex_direct', 'vk_ads', 'tg_ads'].includes(r.source)) continue;
    const wk = getWeekKey(r.date);
    if (!weekMap[wk]) {
      weekMap[wk] = { weekStart: wk, days: new Set(), direct: 0, vk: 0, tg: 0, spend: 0, impressions: 0, clicks: 0 };
    }
    const w = weekMap[wk];
    w.days.add(r.date);
    const sp = Number(r.spend || 0);
    w.spend += sp;
    if (r.source === 'yandex_direct') w.direct += sp;
    if (r.source === 'vk_ads') w.vk += sp;
    if (r.source === 'tg_ads') w.tg += sp;
    w.impressions += r.impressions || 0;
    w.clicks += r.clicks || 0;
  }
  const weeklyStats = Object.values(weekMap)
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
    .map((w) => {
      const daysCount = Math.max(1, w.days.size);
      return {
        ...w,
        daysCount,
        spendPerDay: w.spend / daysCount,
        directPerDay: w.direct / daysCount,
        vkPerDay: w.vk / daysCount,
        tgPerDay: w.tg / daysCount,
        ctr: w.impressions > 0 ? ((w.clicks / w.impressions) * 100).toFixed(2) : '0.00',
        cpc: w.clicks > 0 ? (w.spend / w.clicks).toFixed(2) : '0.00',
      };
    });
  const maxWeekPerDay = Math.max(1, ...weeklyStats.map((w) => w.spendPerDay));

  return (
    <div className="space-y-5 border-t border-slate-200 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Сводка: Маркетинг + Продукт (Unit-экономика)</h2>
          <p className="text-xs text-slate-500">
            Сквозная аналитика от рекламных расходов до реальных пользователей в продукте
          </p>
        </div>
      </div>

      {/* 1. Воронка портфеля */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            Общая воронка портфеля
            <InfoTip text="Суммарная воронка по всем 40 проектам за выбранный период: Показы и Клики из рекламных систем → Конверсии/Установки → Реальные новые пользователи (New Users) из продуктовых API. Общий CAC = Весь расход / Все New Users." />
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={includeOwnMarketing}
              onChange={(e) => setIncludeOwnMarketing(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300"
            />
            Учитывать расход проекта
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Расход</div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {loading ? '...' : `${Math.round(totalSpend).toLocaleString('ru-RU')} ₽`}
            </div>
          </div>
          <div className="flex items-start justify-between rounded-lg bg-slate-50 p-3">
            <div>
              <div className="text-[11px] text-slate-500">Показы</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {loading ? '...' : totalImpressions.toLocaleString('ru-RU')}
              </div>
            </div>
            <ArrowRight className="hidden h-4 w-4 self-center text-slate-300 sm:block" />
          </div>
          <div className="flex items-start justify-between rounded-lg bg-slate-50 p-3">
            <div>
              <div className="text-[11px] text-slate-500">
                Клики (CTR {totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : 0}%)
              </div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {loading ? '...' : totalClicks.toLocaleString('ru-RU')}
              </div>
            </div>
            <ArrowRight className="hidden h-4 w-4 self-center text-slate-300 sm:block" />
          </div>
          <div className="flex items-start justify-between rounded-lg bg-slate-50 p-3">
            <div>
              <div className="text-[11px] text-slate-500">Конверсии / Уст.</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {loading ? '...' : `${totalConversions.toLocaleString('ru-RU')} / ${totalInstalls.toLocaleString('ru-RU')}`}
              </div>
              {!loading && (
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Уст. без орг.: {totalPaidInstalls.toLocaleString('ru-RU')}
                </div>
              )}
            </div>
            <ArrowRight className="hidden h-4 w-4 self-center text-slate-300 sm:block" />
          </div>
          <div className="rounded-lg bg-indigo-50 p-3">
            <div className="text-[11px] text-indigo-700">
              New Users (CAC {totalNewUsers > 0 ? Math.round(totalSpend / totalNewUsers) : 0} ₽)
            </div>
            <div className="mt-1 text-lg font-bold text-indigo-900">
              {loading ? '...' : totalNewUsers.toLocaleString('ru-RU')}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Срез по каналам + 3. Динамика Расход vs New Users */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
            Эффективность каналов
            <InfoTip text="Сравнение Яндекс Директа, VK Ads и TG Ads: доля бюджета, средний CPC (Расход/Клики), CPA (Расход/Конверсии), CPI (Расход/Установки) и CPA TG (Расход/Старты бота)." />
          </div>
          <div className="space-y-3">
            {channelStats.map((c) => (
              <div key={c.source} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-slate-900">
                  <span>{c.label}</span>
                  <span>{Math.round(c.spend).toLocaleString('ru-RU')} ₽ ({c.share}%)</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-3 font-mono text-[11px] text-slate-600">
                  <span>CPC: {c.cpc} ₽</span>
                  <span>CPA: {c.cpa} ₽</span>
                  {c.inst > 0 && <span>CPI: {c.cpi} ₽</span>}
                  {c.botStarts > 0 && <span>CPA TG: {c.cpaTg} ₽</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              Динамика: Расход (₽) vs Новые юзеры
              <InfoTip text="Синие столбцы — суммарный рекламный расход за день по выбранному каналу. Зелёные столбцы — новые регистрации (New Users) в продуктах за этот же день." />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px]">
                {(
                  [
                    ['all', 'Все'],
                    ['yandex_direct', 'Яндекс'],
                    ['vk_ads', 'VK Ads'],
                    ['tg_ads', 'TG Ads'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSpendChannelFilter(key)}
                    className={`rounded-md px-2 py-0.5 font-medium transition-colors ${spendChannelFilter === key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" /> Расход
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> New Users
                </span>
              </div>
            </div>
          </div>
          <div className="flex h-56 items-end gap-1.5 overflow-x-auto pt-4 pb-1">
            {dailySeries.map((d) => (
              <div key={d.date} className="group relative flex h-full min-w-[24px] flex-1 flex-col items-center justify-end">
                <div className="pointer-events-none absolute top-1 z-20 hidden rounded bg-slate-900 px-2 py-1 text-[10px] text-white whitespace-nowrap shadow-lg group-hover:block">
                  {formatDateRu(d.date)}: {Math.round(d.spend).toLocaleString('ru-RU')} ₽ · {d.newUsers} юзеров
                </div>
                <div className="flex h-full w-full items-end gap-0.5">
                  <div
                    style={{ height: `${Math.max(3, Math.round((d.spend / maxSpendDay) * 100))}%` }}
                    className="flex-1 rounded-t bg-indigo-500/85"
                  />
                  <div
                    style={{ height: `${Math.max(3, Math.round((d.newUsers / maxNewDay) * 100))}%` }}
                    className="flex-1 rounded-t bg-emerald-500/85"
                  />
                </div>
                <span className="mt-1 text-[10px] text-slate-400">{formatShortDateRu(d.date)}</span>
              </div>
            ))}
          </div>
          {(() => {
            const fSpend = dailySeries.reduce((a, d) => a + d.spend, 0);
            const fNew = dailySeries.reduce((a, d) => a + d.newUsers, 0);
            const daysCnt = dailySeries.length || 1;
            const fCac = fNew > 0 ? Math.round(fSpend / fNew) : 0;
            return (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                <div>
                  Расход: <span className="font-mono font-semibold text-slate-900">{Math.round(fSpend).toLocaleString('ru-RU')} ₽</span>
                </div>
                <div>
                  New Users: <span className="font-mono font-semibold text-slate-900">{fNew.toLocaleString('ru-RU')}</span>
                </div>
                <div>
                  В день: <span className="font-mono font-semibold text-slate-900">{Math.round(fSpend / daysCnt).toLocaleString('ru-RU')} ₽</span>
                  {' · '}
                  <span className="font-mono font-semibold text-slate-900">{Math.round(fNew / daysCnt).toLocaleString('ru-RU')} юз.</span>
                </div>
                <div>
                  CAC: <span className="font-mono font-semibold text-indigo-600">{fCac > 0 ? `${fCac} ₽` : '—'}</span>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* 4. Матрица отбора кандидатов */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            Кандидаты (низкий CAC + высокая глубина ИИ)
            <InfoTip text="Проекты с расходом > 10 000 ₽, минимум 100 новыми юзерами и глубиной использования ИИ (Tool Calls / DAU) >= 5, отсортированные по самому дешёвому CAC (Расход / New Users)." />
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={includeOwnMarketing}
              onChange={(e) => setIncludeOwnMarketing(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300"
            />
            Учитывать расход проекта
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {candidates.map((c) => (
            <div key={c.id} className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">{c.name}</span>
                <span className="font-mono text-emerald-700 font-semibold">CAC: {c.cac} ₽</span>
              </div>
              <div className="mt-1 flex gap-3 text-[11px] text-slate-600">
                <span>Глубина: <b>{c.depth}</b></span>
                <span>New: <b>{c.newUsers}</b></span>
                <span>Рост DAU: <b>{c.growthPct > 0 ? `+${c.growthPct}%` : `${c.growthPct}%`}</b></span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Расход по проектам (горизонтальный stacked bar) */}
      {projectSpendBars.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
              Расход по проектам ({projectSpendBars.length})
              <InfoTip text="Распределение рекламного бюджета по каждому проекту с разбивкой по каналам: Директ (синий), VK Ads (оранжевый), Telegram Ads (зелёный)." />
              {(() => {
                const totalAllocated = Object.values(tranchesMap).reduce(
                  (acc, tr) => acc + tr * trancheAmountRub,
                  0
                );
                if (totalAllocated <= 0) return null;
                return (
                  <span className="ml-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    Выделено всего: {totalAllocated.toLocaleString('ru-RU')} ₽
                  </span>
                );
              })()}
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" /> Директ
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-orange-500" /> VK Ads
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Telegram Ads
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-violet-500" /> Посевы
              </span>
            </div>
          </div>
          <div className="space-y-1.5">
            {(showAllSpendBars ? projectSpendBars : projectSpendBars.slice(0, 10)).map((p) => (
              <div
                key={p.id}
                className="group relative flex flex-col gap-1 rounded-md px-1 py-1 text-xs transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-3 sm:py-0.5"
              >
                <div className="flex items-center justify-between gap-2 sm:contents">
                  <div className="truncate text-slate-700 sm:w-40 sm:shrink-0" title={`${p.id} ${p.name}`}>
                    <span className="font-mono text-slate-400">{p.id}</span> {p.name}
                  </div>
                  <div className="shrink-0 text-right font-mono text-[11px] text-slate-600 sm:order-3 sm:w-52 sm:text-xs">
                    {Math.round(p.total).toLocaleString('ru-RU')}
                    {(tranchesMap[p.id] || 0) > 0 ? (() => {
                      const alloc = tranchesMap[p.id] * trancheAmountRub;
                      const pct = Math.round((p.total / alloc) * 100);
                      return (
                        <>
                          {` / ${alloc.toLocaleString('ru-RU')} ₽ `}
                          <span className={pct >= 100 ? 'font-semibold text-rose-600' : 'text-slate-400'}>
                            ({pct}%)
                          </span>
                        </>
                      );
                    })() : (
                      ' ₽'
                    )}
                  </div>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded bg-slate-100 transition-transform duration-200 group-hover:scale-y-110 sm:order-2 sm:h-4 sm:flex-1">
                  <div
                    style={{ width: `${(p.direct / maxProjectSpend) * 100}%` }}
                    className="h-full bg-blue-500 transition-opacity group-hover:opacity-95"
                  />
                  <div
                    style={{ width: `${(p.vk / maxProjectSpend) * 100}%` }}
                    className="h-full bg-orange-500 transition-opacity group-hover:opacity-95"
                  />
                  <div
                    style={{ width: `${(p.tg / maxProjectSpend) * 100}%` }}
                    className="h-full bg-emerald-500 transition-opacity group-hover:opacity-95"
                  />
                  <div
                    style={{ width: `${(p.seedings / maxProjectSpend) * 100}%` }}
                    className="h-full bg-violet-500 transition-opacity group-hover:opacity-95"
                  />
                </div>
                <div className="pointer-events-none absolute left-44 -top-8 z-20 hidden rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] text-white shadow-lg whitespace-nowrap group-hover:block">
                  Директ: {Math.round(p.direct).toLocaleString('ru-RU')} ₽
                  {p.vk > 0 ? ` · VK: ${Math.round(p.vk).toLocaleString('ru-RU')} ₽` : ''}
                  {p.tg > 0 ? ` · TG: ${Math.round(p.tg).toLocaleString('ru-RU')} ₽` : ''}
                  {p.seedings > 0 ? ` · Посевы: ${Math.round(p.seedings).toLocaleString('ru-RU')} ₽` : ''}
                </div>
              </div>
            ))}
          </div>
          {projectSpendBars.length > 10 && (
            <button
              type="button"
              onClick={() => setShowAllSpendBars((v) => !v)}
              className="mt-3 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              {showAllSpendBars ? 'Свернуть до 10' : `Показать все (${projectSpendBars.length})`}
            </button>
          )}
        </div>
      )}

      {/* 6. Реклама по неделям */}
      {weeklyStats.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-5">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              Реклама по неделям
              <InfoTip text="Сводка по календарным неделям (Пн–Вс). Для корректного сравнения неполных недель смотрите колонку «Расход в день, ₽»." />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 whitespace-nowrap">
                    <th className="py-2">Неделя с</th>
                    <th className="py-2 text-right">Дней</th>
                    <th className="py-2 text-right">Расход, ₽</th>
                    <th className="py-2 text-right">Расход в день, ₽</th>
                    <th className="py-2 text-right">Показы</th>
                    <th className="py-2 text-right">Клики</th>
                    <th className="py-2 text-right">CTR, %</th>
                    <th className="py-2 text-right">CPC, ₽</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {weeklyStats.map((w) => (
                    <tr key={w.weekStart}>
                      <td className="py-2 font-sans font-medium text-slate-900">{w.weekStart}</td>
                      <td className="py-2 text-right">{w.daysCount}</td>
                      <td className="py-2 text-right font-semibold">
                        {Math.round(w.spend).toLocaleString('ru-RU')}
                      </td>
                      <td className="py-2 text-right text-indigo-600 font-semibold">
                        {Math.round(w.spendPerDay).toLocaleString('ru-RU')}
                      </td>
                      <td className="py-2 text-right">{w.impressions.toLocaleString('ru-RU')}</td>
                      <td className="py-2 text-right">{w.clicks.toLocaleString('ru-RU')}</td>
                      <td className="py-2 text-right">{w.ctr}%</td>
                      <td className="py-2 text-right">{w.cpc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold text-slate-700">Расход в день по неделям</div>
            <div className="space-y-2">
              {weeklyStats.map((w) => (
                <div
                  key={w.weekStart}
                  className="group relative flex items-center gap-3 rounded-md px-1 py-0.5 text-xs transition-colors hover:bg-slate-50"
                >
                  <div className="w-28 shrink-0 text-slate-600">
                    {formatDateRu(w.weekStart)} ({w.daysCount} дн.)
                  </div>
                  <div className="pointer-events-none absolute left-32 -top-2 z-30 hidden -translate-y-full rounded-lg bg-slate-900 px-3 py-2 text-[11px] text-white shadow-lg whitespace-nowrap group-hover:block">
                    <div className="mb-1 font-semibold text-slate-200">
                      Неделя с {formatDateRu(w.weekStart)} ({w.daysCount} дн.)
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-blue-500" />
                      <span>Яндекс Директ: {Math.round(w.directPerDay).toLocaleString('ru-RU')} ₽/день</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-orange-500" />
                      <span>VK Ads: {Math.round(w.vkPerDay).toLocaleString('ru-RU')} ₽/день</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      <span>TG Ads: {Math.round(w.tgPerDay).toLocaleString('ru-RU')} ₽/день</span>
                    </div>
                  </div>
                  <div className="flex h-5 flex-1 overflow-hidden rounded bg-slate-100 transition-transform duration-200 group-hover:scale-y-110">
                    <div
                      style={{ width: `${(w.directPerDay / maxWeekPerDay) * 100}%` }}
                      className="h-full bg-blue-500"
                    />
                    <div
                      style={{ width: `${(w.vkPerDay / maxWeekPerDay) * 100}%` }}
                      className="h-full bg-orange-500"
                    />
                    <div
                      style={{ width: `${(w.tgPerDay / maxWeekPerDay) * 100}%` }}
                      className="h-full bg-emerald-500"
                    />
                  </div>
                  <div className="w-28 shrink-0 text-right font-mono text-slate-700">
                    {Math.round(w.spendPerDay).toLocaleString('ru-RU')} ₽/день
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7. Срез по Доменам и Форм-факторам (над Unit-экономикой, с раскрытием проектов) */}
      {(() => {
        const groupMap: Record<
          string,
          {
            label: string;
            projects: number;
            spend: number;
            newUsers: number;
            sumDau: number;
            sumDepth: number;
            items: typeof unitRows;
          }
        > = {};

        for (const r of unitRows) {
          const tax = STARTUP_TAXONOMY[r.id];
          if (!tax) continue;
          const keys =
            taxonomyTab === 'domain'
              ? [tax.domain]
              : taxonomyTab === 'format'
                ? (tax.multiFormats || tax.formats)
                : tax.hypothesis
                  ? [tax.hypothesis]
                  : [];
          for (const k of keys) {
            if (!groupMap[k]) {
              groupMap[k] = { label: k, projects: 0, spend: 0, newUsers: 0, sumDau: 0, sumDepth: 0, items: [] };
            }
            groupMap[k].projects += 1;
            groupMap[k].spend += r.spend;
            groupMap[k].newUsers += r.newUsers;
            groupMap[k].sumDau += r.sumDau;
            groupMap[k].sumDepth += r.depth;
            groupMap[k].items.push(r);
          }
        }

        const taxRows = Object.values(groupMap).sort((a, b) => b.spend - a.spend);

        return (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                Срез по типам стартапов и форм-факторам
                <InfoTip text="Кликните на любую строку, чтобы раскрыть все проекты внутри этого домена или форм-фактора и сравнить их между собой." />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={includeOwnMarketing}
                    onChange={(e) => setIncludeOwnMarketing(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300"
                  />
                  Учитывать расход проекта
                </label>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setTaxonomyTab('domain')}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${taxonomyTab === 'domain' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    По Доменам
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaxonomyTab('format')}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${taxonomyTab === 'format' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    По Форм-факторам
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaxonomyTab('hypothesis')}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${taxonomyTab === 'hypothesis' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    По Гипотезам
                  </button>
                </div>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 whitespace-nowrap">
                  <th className="w-6 py-2"></th>
                  <th className="py-2">
                    {taxonomyTab === 'domain'
                      ? 'Домен'
                      : taxonomyTab === 'format'
                        ? 'Форм-фактор'
                        : 'Гипотеза'}
                  </th>
                  <th className="py-2 text-right">Проектов</th>
                  <th className="py-2 text-right">Расход (₽)</th>
                  <th className="py-2 text-right">New Users</th>
                  <th className="py-2 text-right">Ср. CAC (₽)</th>
                  <th className="py-2 text-right">Ср. DAU</th>
                  <th className="py-2 text-right">Ср. Глубина ИИ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {taxRows.map((t) => {
                  const isOpen = Boolean(expandedTax[t.label]);
                  const sortedItems = [...t.items].sort((a, b) => b.spend - a.spend);
                  return (
                    <React.Fragment key={t.label}>
                      <tr
                        onClick={() => setExpandedTax((prev) => ({ ...prev, [t.label]: !prev[t.label] }))}
                        className="cursor-pointer hover:bg-slate-50/70"
                      >
                        <td className="py-2 text-slate-400">
                          {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        </td>
                        <td className="py-2 font-sans font-medium text-slate-900">{t.label}</td>
                        <td className="py-2 text-right">{t.projects}</td>
                        <td className="py-2 text-right font-semibold">{Math.round(t.spend).toLocaleString('ru-RU')}</td>
                        <td className="py-2 text-right">{t.newUsers.toLocaleString('ru-RU')}</td>
                        <td className="py-2 text-right font-semibold text-indigo-600">
                          {t.newUsers > 0 ? Math.round(t.spend / t.newUsers) : '—'}
                        </td>
                        <td className="py-2 text-right">
                          {(t.items.length > 0
                            ? Math.round(t.items.reduce((a, it) => a + it.avgDau, 0) / t.items.length)
                            : 0
                          ).toLocaleString('ru-RU')}
                        </td>
                        <td className="py-2 text-right">{t.projects > 0 ? (t.sumDepth / t.projects).toFixed(1) : '—'}</td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={8} className="px-6 py-2">
                            <table className="w-full text-left text-[11px]">
                              <thead>
                                <tr className="border-b border-slate-200 text-slate-500 whitespace-nowrap">
                                  <th className="py-1">Проект</th>
                                  <th className="py-1 text-right">Расход (₽)</th>
                                  <th className="py-1 text-right">New Users</th>
                                  <th className="py-1 text-right">CAC (₽)</th>
                                  <th className="py-1 text-right">Ср. DAU</th>
                                  <th className="py-1 text-right">Ср. глубина ИИ</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/60 font-mono">
                                {sortedItems.map((item) => (
                                  <tr
                                    key={item.id}
                                    onClick={() => setDetailStartup({ id: item.id, name: item.name })}
                                    className="cursor-pointer hover:bg-indigo-50/50"
                                  >
                                    <td className="py-1 font-sans text-slate-800">
                                      <span className="font-medium">{item.name}</span>{' '}
                                      <span className="font-mono text-slate-400">{item.id}</span>
                                    </td>
                                    <td className="py-1 text-right">{Math.round(item.spend).toLocaleString('ru-RU')}</td>
                                    <td className="py-1 text-right">{item.newUsers.toLocaleString('ru-RU')}</td>
                                    <td className="py-1 text-right text-indigo-600">{item.cac > 0 ? item.cac : '—'}</td>
                                    <td className="py-1 text-right">{item.avgDau.toLocaleString('ru-RU')}</td>
                                    <td className="py-1 text-right">{item.depth}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })()}

      {/* Тех аудит: сводка */}
      {(() => {
        const taVals = Object.values(techAuditMap);
        const totalProjects = taVals.length || unitRows.length;
        const totalChecked = taVals.filter(
          (a) => a.dau_status !== '' || a.tool_calls_status !== ''
        ).length;
        const fullCompliant = taVals.filter(
          (a) => a.dau_status === 'compliant' && a.tool_calls_status === 'compliant'
        ).length;
        const partialCompliant = taVals.filter(
          (a) =>
            (a.dau_status === 'compliant' || a.tool_calls_status === 'compliant') &&
            !(a.dau_status === 'compliant' && a.tool_calls_status === 'compliant')
        ).length;
        const dauIssues = taVals.filter(
          (a) => a.dau_status === 'partial' || a.dau_status === 'non_compliant'
        ).length;
        const tcIssues = taVals.filter(
          (a) => a.tool_calls_status === 'partial' || a.tool_calls_status === 'non_compliant'
        ).length;

        return (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 text-sm font-semibold text-slate-900">Тех аудит</div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-500">Всего проверено</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {totalChecked}{' '}
                  <span className="text-xs font-normal text-slate-400">/ {totalProjects}</span>
                </div>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-500">Полностью соответствуют</div>
                <div className="mt-1 text-lg font-bold text-emerald-700">
                  {fullCompliant}{' '}
                  <span className="text-xs font-normal text-slate-400">/ {totalProjects}</span>
                </div>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-500">Частично (≥1 зелёная)</div>
                <div className="mt-1 text-lg font-bold text-amber-700">{partialCompliant}</div>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-500">Проблем с DAU</div>
                <div className="mt-1 text-lg font-bold text-rose-700">{dauIssues}</div>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-500">Проблем с Tool Calls</div>
                <div className="mt-1 text-lg font-bold text-rose-700">{tcIssues}</div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 8. Сводная таблица Unit-экономики */}
      {(() => {
        const periodDays = Math.max(
          1,
          Math.round(
            (new Date(dateTo + 'T00:00:00Z').getTime() - new Date(dateFrom + 'T00:00:00Z').getTime()) /
            (24 * 3600 * 1000)
          ) + 1
        );
        const unitColsMeta = [
          { key: 'format', label: 'Форм-фактор' },
          { key: 'spend', label: 'Расход (₽)' },
          { key: 'new_users', label: 'New Users' },
          { key: 'total_users', label: 'Total Users' },
          { key: 'cac', label: 'CAC (₽)' },
          { key: 'cpi', label: 'CPI (₽)' },
          { key: 'dau', label: 'Ср. DAU' },
          { key: 'avg_dau_7', label: 'Ср. DAU 7д' },
          { key: 'avg_dau_14', label: 'Ср. DAU 14д' },
          { key: 'max_dau', label: 'Макс. DAU' },
          { key: 'depth', label: 'Ср. глубина ИИ' },
          { key: 'avg_daily_depth', label: 'Среднесут. глубина' },
          { key: 'new_ai_dau', label: 'Ср. AI DAU' },
          { key: 'new_ai_users', label: 'AI New Users' },
          { key: 'cac_new', label: 'CAC New (₽)' },
          { key: 'depth_new', label: 'Глубина NEW' },
          { key: 'depth_new_tools', label: 'Глубина NEW (+Tools)' },
          { key: 'avg_daily_depth_new', label: 'Среднесут. глубина NEW' },
          { key: 'avg_daily_depth_new_tools', label: 'Среднесут. глубина NEW (+Tools)' },
          { key: 'depth_contest', label: 'Глубина (конкурс)' },
          { key: 'avg_daily_depth_contest', label: 'Среднесут. глубина (конкурс)' },
          { key: 'depth_all_ai', label: 'Глубина (all / ai)' },
          { key: 'avg_daily_depth_all_ai', label: 'Среднесут. глубина (all / ai)' },
          { key: 'new_llm_requests', label: 'New LLM' },
          { key: 'cost_dau', label: 'Цена 1 DAU' },
        ];
        const isVis = (k: string) => !hiddenUnitCols[k];

        return (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                Unit-экономика по всем проектам
                <InfoTip text="CAC = Расход / New Users (стоимость привлечения реального пользователя). Цена 1 DAU = Расход / Сумма DAU. Глубина = Tool Calls / DAU. Кликните по заголовку колонки для сортировки." />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={includeOwnMarketing}
                    onChange={(e) => setIncludeOwnMarketing(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300"
                  />
                  Учитывать расход проекта
                </label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={unitSearch}
                    onChange={(e) => setUnitSearch(e.target.value)}
                    placeholder="Поиск по ID или названию..."
                    className="w-52 rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsColsMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Columns className="h-3.5 w-3.5 text-slate-500" />
                    Столбцы
                  </button>
                  {isColsMenuOpen && (
                    <div className="absolute right-0 top-9 z-40 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                      <div className="mb-1.5 flex items-center justify-between px-1.5 text-[11px] font-semibold text-slate-500">
                        <span>Видимые столбцы</span>
                        <button
                          type="button"
                          onClick={() => setIsColsMenuOpen(false)}
                          className="text-slate-400 hover:text-slate-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="max-h-[70vh] space-y-1 overflow-y-auto">
                        {unitColsMeta.map((c) => (
                          <label
                            key={c.key}
                            className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              checked={isVis(c.key)}
                              onChange={() => toggleUnitCol(c.key)}
                              className="rounded border-slate-300 text-indigo-600"
                            />
                            <span>{c.label}</span>
                          </label>
                        ))}
                        {customUnitCols.map((cc) => (
                          <div
                            key={cc.id}
                            className="flex items-center justify-between rounded px-1.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <label className="flex cursor-pointer items-center gap-2 truncate">
                              <input
                                type="checkbox"
                                checked={isVis(cc.id)}
                                onChange={() => toggleUnitCol(cc.id)}
                                className="rounded border-slate-300 text-indigo-600"
                              />
                              <span className="truncate">{cc.name}</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomCol(cc.id)}
                              title="Удалить столбец"
                              className="ml-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddColOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Добавить столбец
                </button>
              </div>
            </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 leading-tight">
              <th
                onMouseEnter={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Проект', desc: 'Название проекта, ID, ссылки, техаудит и собственный маркетинг' });
                }}
                onMouseLeave={() => setColHover(null)}
                className="py-2 pr-2.5"
              >
                Проект
              </th>
              {isVis('format') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Форм-фактор', desc: 'Форм-фактор продукта (бот, веб, мобильное приложение и т.д.)' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  className="px-2.5 py-2"
                >
                  Форм-фактор
                </th>
              )}
              {isVis('spend') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Расход (₽)', desc: 'Сумма расходов из рекламных кабинетов за период (+ собственный маркетинг, если включена галочка)' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('spend')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  Расход (₽) {sortBy === 'spend' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('new_users') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'New Users', desc: 'Новые уникальные пользователи за выбранный период из продуктового API' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('new_users')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  New Users {sortBy === 'new_users' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('total_users') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Total Users', desc: 'Накопленное общее количество пользователей на конец периода' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('total_users')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  Total Users {sortBy === 'total_users' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('cac') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'CAC (₽)', desc: 'Стоимость привлечения нового пользователя: Расход / New Users' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('cac')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  CAC (₽) {sortBy === 'cac' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('cpi') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'CPI (₽)', desc: 'Стоимость установки: Расход / Установки (кабинеты + AppMetrica)' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  className="px-2.5 py-2 text-right"
                >
                  CPI (₽)
                </th>
              )}
              {isVis('dau') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Ср. DAU', desc: 'Средний DAU за период: Сумма DAU / Кол-во дней с данными' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('dau')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  Ср. DAU {sortBy === 'dau' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('avg_dau_7') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Ср. DAU 7д', desc: 'Средний DAU за последние 7 дней' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('avg_dau_7')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  Ср. DAU 7д {sortBy === 'avg_dau_7' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('avg_dau_14') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Ср. DAU 14д', desc: 'Средний DAU за последние 14 дней' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('avg_dau_14')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  Ср. DAU 14д {sortBy === 'avg_dau_14' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('max_dau') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Макс. DAU', desc: 'Максимальный дневной DAU за выбранный период' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('max_dau')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  Макс. DAU {sortBy === 'max_dau' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('depth') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Ср. глубина ИИ', desc: 'Взвешенная глубина ИИ за выбранный период (N дней): Сумма (LLM + Tool requests) / Сумма DAU' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('depth')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  Ср. глубина ИИ {sortBy === 'depth' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('avg_daily_depth') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Среднесут. глубина', desc: 'Среднесуточная глубина: (Глубина_1 + ... + Глубина_N) / N дней' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('avg_daily_depth')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  Среднесут. глубина {sortBy === 'avg_daily_depth' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('cost_dau') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Цена 1 DAU', desc: 'Стоимость 1 активного пользователя в день: Расход / Сумма DAU' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('cost_dau')}
                  className="cursor-pointer px-2.5 py-2 text-right hover:text-slate-900"
                >
                  Цена 1 DAU {sortBy === 'cost_dau' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('new_ai_dau') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Ср. AI DAU', desc: 'Среднее за день кол-во уникальных пользователей, совершивших целевое действие с вызовом LLM (new_ai_dau)' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('new_ai_dau')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  Ср. AI DAU {sortBy === 'new_ai_dau' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('new_ai_users') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'AI New Users', desc: 'Новые пользователи за период, совершившие первое целевое действие с вызовом LLM (new_ai_users)' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('new_ai_users')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  AI New Users {sortBy === 'new_ai_users' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('new_llm_requests') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'New LLM', desc: 'Фактические запросы к LLM, инициированные пользователем, без фоновых/служебных вызовов (new_llm_requests)' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('new_llm_requests')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  New LLM {sortBy === 'new_llm_requests' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('cac_new') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'CAC New (₽)', desc: 'Стоимость привлечения нового активного AI-пользователя: Расход / AI New Users (учитывает галочку «Учитывать расход проекта»)' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('cac_new')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  CAC New (₽) {sortBy === 'cac_new' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('depth_new') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Глубина NEW', desc: 'Новая глубина ИИ: Сумма new_llm_requests / Сумма new_ai_dau' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('depth_new')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  Глубина NEW {sortBy === 'depth_new' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('depth_new_tools') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Глубина NEW (+Tools)', desc: '(Сумма new_llm_requests + Сумма tool_requests) / Сумма new_ai_dau' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('depth_new_tools')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  Глубина NEW (+Tools) {sortBy === 'depth_new_tools' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('avg_daily_depth_new') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Среднесут. глубина NEW', desc: '(Глубина_NEW_1 + ... + Глубина_NEW_N) / N дней, где Глубина_NEW = new_llm_requests / new_ai_dau' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('avg_daily_depth_new')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  Среднесут. глубина NEW {sortBy === 'avg_daily_depth_new' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('avg_daily_depth_new_tools') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Среднесут. глубина NEW (+Tools)', desc: '(Глубина_1 + ... + Глубина_N) / N дней, где Глубина = (new_llm_requests + tool_requests) / new_ai_dau' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('avg_daily_depth_new_tools')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  Среднесут. глубина NEW (+Tools) {sortBy === 'avg_daily_depth_new_tools' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('depth_contest') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Глубина (конкурс)', desc: '(Сумма new_llm_requests + Сумма tool_requests) / Сумма DAU (за дни с данными new_llm_requests)' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('depth_contest')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  Глубина (конкурс) {sortBy === 'depth_contest' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('avg_daily_depth_contest') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Среднесут. глубина (конкурс)', desc: '(Глубина_1 + ... + Глубина_N) / N дней, где Глубина = (new_llm_requests + tool_requests) / DAU' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('avg_daily_depth_contest')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  Среднесут. глубина (конкурс) {sortBy === 'avg_daily_depth_contest' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('depth_all_ai') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Глубина (all / ai)', desc: '(Сумма llm_requests + Сумма tool_requests) / Сумма new_ai_dau (взвешенная)' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('depth_all_ai')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  Глубина (all / ai) {sortBy === 'depth_all_ai' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {isVis('avg_daily_depth_all_ai') && (
                <th
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setColHover({ x: rect.left + rect.width / 2, y: rect.top, title: 'Среднесут. глубина (all / ai)', desc: '(Глубина_1 + ... + Глубина_N) / N дней, где Глубина = (llm_requests + tool_requests) / new_ai_dau' });
                  }}
                  onMouseLeave={() => setColHover(null)}
                  onClick={() => handleSort('avg_daily_depth_all_ai')}
                  className="cursor-pointer px-2.5 py-2 text-right text-indigo-600 hover:text-indigo-900"
                >
                  Среднесут. глубина (all / ai) {sortBy === 'avg_daily_depth_all_ai' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </th>
              )}
              {customUnitCols.filter((cc) => isVis(cc.id)).map((cc) => (
                <th key={cc.id} className="py-2 text-right" title={cc.formula}>
                  <div className="inline-flex items-center justify-end gap-1">
                    <span>{cc.name}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomCol(cc.id)}
                      title="Удалить столбец"
                      className="text-slate-300 hover:text-rose-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-mono">
            {sortedUnit.map((r) => (
              <tr
                key={r.id}
                onClick={() => setDetailStartup({ id: r.id, name: r.name })}
                className="cursor-pointer hover:bg-slate-50"
              >
                <td className="py-2 font-sans">
                        <div className="relative flex items-center gap-1.5">
                          <span className="font-medium text-slate-900">{r.name}</span>
                          {(() => {
                            const urls = solutionUrlsMap[r.id] || [];
                            if (urls.length === 0) return null;
                            const isOpen = openUrlMenuId === r.id;
                            return (
                              <div className="relative" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => setOpenUrlMenuId(isOpen ? null : r.id)}
                                  title="Ссылки на решение"
                                  className="rounded p-0.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </button>
                                {isOpen && (
                                  <div className="absolute left-0 top-6 z-30 min-w-[200px] rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg">
                                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                      Выберите решение
                                    </div>
                                    {urls.map((u, idx) => (
                                      <a
                                        key={idx}
                                        href={u}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => setOpenUrlMenuId(null)}
                                        className="flex items-center gap-1.5 rounded px-2 py-1.5 text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                                      >
                                        <ExternalLink className="h-3 w-3 shrink-0" />
                                        <span className="truncate">{u.replace(/^https?:\/\//, '')}</span>
                                      </a>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                          <span className="font-mono text-slate-400">{r.id}</span>
                          {(() => {
                            const ta = techAuditMap[r.id];
                            const dotColor = (st?: string) => {
                              if (st === 'compliant') return 'bg-emerald-500';
                              if (st === 'partial') return 'bg-amber-400';
                              if (st === 'non_compliant') return 'bg-rose-500';
                              return 'bg-slate-300';
                            };
                            const statusLabel = (st?: string) => {
                              if (st === 'compliant') return 'Соответствует';
                              if (st === 'partial') return 'Частично соответствует';
                              if (st === 'non_compliant') return 'Не соответствует';
                              return 'Не проверено';
                            };
                            return (
                              <button
                                type="button"
                                className="ml-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-slate-100"
                                onMouseEnter={(e) => {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setTaHover({
                                    x: rect.left,
                                    y: rect.top,
                                    dau: ta?.dau_status || '',
                                    tc: ta?.tool_calls_status || '',
                                    nu: ta?.new_users_status || '',
                                  });
                                }}
                                onMouseLeave={() => setTaHover(null)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTaHover(null);
                                  setTechAuditModal({ id: r.id, name: r.name });
                                }}
                              >
                                <span className={`h-2 w-2 rounded-full ${dotColor(ta?.dau_status)}`} />
                                <span className={`h-2 w-2 rounded-full ${dotColor(ta?.tool_calls_status)}`} />
                                <span className={`h-2 w-2 rounded-full ${dotColor(ta?.new_users_status)}`} />
                              </button>
                            );
                          })()}
                          {(r.ownSpend > 0 || (ownMarketingMap[r.id]?.channels?.length || 0) > 0) && (
                            <span
                              className="ml-1 inline-flex cursor-help items-center rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold text-amber-800"
                              onMouseEnter={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setOwnMktHover({ x: rect.left, y: rect.top, id: r.id, programSpend: r.programSpend });
                              }}
                              onMouseLeave={() => setOwnMktHover(null)}
                              onClick={(e) => e.stopPropagation()}
                            >
                              М
                            </span>
                          )}
                        </div>
                      </td>
                      {isVis('format') && (
                        <td className="max-w-[170px] py-2 pr-3 font-sans text-[10px] leading-tight text-slate-500">
                          {(STARTUP_TAXONOMY[r.id]?.multiFormats || []).join(', ') || '—'}
                        </td>
                      )}
                      {isVis('spend') && (
                        <td
                          title={
                            r.ownSpend > 0
                              ? `Реклама программы: ${Math.round(r.programSpend).toLocaleString('ru-RU')} ₽\nСобственный маркетинг: ${Math.round(r.ownSpend).toLocaleString('ru-RU')} ₽`
                              : undefined
                          }
                          className="py-2 text-right font-semibold"
                        >
                          {Math.round(r.spend).toLocaleString('ru-RU')}
                        </td>
                      )}
                      {isVis('new_users') && <td className="py-2 text-right">{r.newUsers.toLocaleString('ru-RU')}</td>}
                      {isVis('total_users') && <td className="py-2 text-right">{r.totalUsers.toLocaleString('ru-RU')}</td>}
                      {isVis('cac') && (
                        <td className="py-2 text-right font-semibold text-indigo-600">{r.cac > 0 ? r.cac : '—'}</td>
                      )}
                      {isVis('cpi') && <td className="py-2 text-right">{r.cpi > 0 ? r.cpi : '—'}</td>}
                      {isVis('dau') && (
                        <td className="py-2 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <span>{r.avgDau.toLocaleString('ru-RU')}</span>
                            {STARTUP_TAXONOMY[r.id]?.dauDefinition && (
                              <div
                                className="group relative inline-flex items-center font-sans"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <HelpCircle className="h-3.5 w-3.5 cursor-help text-slate-400 hover:text-indigo-600" />
                                <div className="pointer-events-none absolute right-0 top-5 z-30 hidden w-80 rounded-lg bg-slate-900 p-2.5 text-left text-[11px] font-normal leading-relaxed text-white shadow-xl group-hover:block">
                                  <div className="mb-1 font-semibold text-indigo-300">Как считается DAU:</div>
                                  {STARTUP_TAXONOMY[r.id].dauDefinition}
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      )}
                      {isVis('avg_dau_7') && <td className="py-2 text-right">{r.avgDau7.toLocaleString('ru-RU')}</td>}
                      {isVis('avg_dau_14') && <td className="py-2 text-right">{r.avgDau14.toLocaleString('ru-RU')}</td>}
                      {isVis('max_dau') && <td className="py-2 text-right">{r.maxDau.toLocaleString('ru-RU')}</td>}
                      {isVis('depth') && <td className="py-2 text-right">{r.depth}</td>}
                      {isVis('avg_daily_depth') && <td className="py-2 text-right">{r.avgDailyDepth}</td>}
                      {isVis('cost_dau') && <td className="py-2 text-right">{r.costPerDau > 0 ? r.costPerDau : '—'}</td>}
                      {isVis('new_ai_dau') && (
                        <td className="py-2 text-right text-indigo-700">
                          {r.avgNewAiDau != null ? r.avgNewAiDau.toLocaleString('ru-RU') : '—'}
                        </td>
                      )}
                      {isVis('new_ai_users') && (
                        <td className="py-2 text-right text-indigo-700">
                          {r.sumNewAiUsers != null ? r.sumNewAiUsers.toLocaleString('ru-RU') : '—'}
                        </td>
                      )}
                      {isVis('new_llm_requests') && (
                        <td className="py-2 text-right text-indigo-700">
                          {r.sumNewLlm != null ? r.sumNewLlm.toLocaleString('ru-RU') : '—'}
                        </td>
                      )}
                      {isVis('cac_new') && (
                        <td className="py-2 text-right font-semibold text-indigo-700">
                          {r.cacNew != null ? r.cacNew.toLocaleString('ru-RU') : '—'}
                        </td>
                      )}
                      {isVis('depth_new') && (
                        <td className="py-2 text-right text-indigo-700">
                          {r.depthNew != null ? r.depthNew : '—'}
                        </td>
                      )}
                      {isVis('depth_new_tools') && (
                        <td className="py-2 text-right text-indigo-700">
                          {r.depthNewTools != null ? r.depthNewTools : '—'}
                        </td>
                      )}
                      {isVis('avg_daily_depth_new') && (
                        <td className="py-2 text-right text-indigo-700">
                          {r.avgDailyDepthNew != null ? r.avgDailyDepthNew : '—'}
                        </td>
                      )}
                      {isVis('avg_daily_depth_new_tools') && (
                        <td className="py-2 text-right text-indigo-700">
                          {r.avgDailyDepthNewTools != null ? r.avgDailyDepthNewTools : '—'}
                        </td>
                      )}
                      {isVis('depth_contest') && (
                        <td className="py-2 text-right font-semibold text-indigo-700">
                          {r.depthContest != null ? r.depthContest : '—'}
                        </td>
                      )}
                      {isVis('avg_daily_depth_contest') && (
                        <td className="py-2 text-right font-semibold text-indigo-700">
                          {r.avgDailyDepthContest != null ? r.avgDailyDepthContest : '—'}
                        </td>
                      )}
                      {isVis('depth_all_ai') && (
                        <td className="py-2 text-right text-indigo-700">
                          {r.depthAllAi != null ? r.depthAllAi : '—'}
                        </td>
                      )}
                      {isVis('avg_daily_depth_all_ai') && (
                        <td className="py-2 text-right text-indigo-700">
                          {r.avgDailyDepthAllAi != null ? r.avgDailyDepthAllAi : '—'}
                        </td>
                      )}
                      {customUnitCols.filter((cc) => isVis(cc.id)).map((cc) => {
                        const val = evalUnitFormula(cc.formula, {
                          spend: r.spend,
                          new_users: r.newUsers,
                          total_users: r.totalUsers,
                          dau: r.sumDau,
                          avg_dau: r.avgDau,
                          max_dau: r.maxDau,
                          tool_calls: r.sumTc,
                          llm_requests: r.sumLlm,
                          tool_requests: r.sumToolReq,
                          depth: r.depth,
                          d1: r.d1,
                          d3: r.d3,
                          d7: r.d7,
                          d14: r.d14,
                          cac: r.cac,
                          cpi: r.cpi,
                          days: periodDays,
                          new_ai_dau: r.avgNewAiDau ?? 0,
                          new_ai_users: r.sumNewAiUsers ?? 0,
                          new_llm_requests: r.sumNewLlm ?? 0,
                          cac_new: r.cacNew ?? 0,
                          depth_new: r.depthNew ?? 0,
                        });
                        return (
                          <td key={cc.id} className="py-2 text-right font-mono text-slate-700">
                            {val !== null ? (Math.round(val * 10) / 10).toLocaleString('ru-RU') : '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-mono font-semibold text-slate-900">
                  <td className="py-2.5 font-sans">Итого / Среднее ({sortedUnit.length})</td>
                  {isVis('format') && <td className="py-2.5" />}
                  {isVis('spend') && <td className="py-2.5 text-right">{Math.round(totalSpend).toLocaleString('ru-RU')}</td>}
                  {isVis('new_users') && <td className="py-2.5 text-right">{totalNewUsers.toLocaleString('ru-RU')}</td>}
                  {isVis('total_users') && (
                    <td className="py-2.5 text-right">{sortedUnit.reduce((a, r) => a + r.totalUsers, 0).toLocaleString('ru-RU')}</td>
                  )}
                  {isVis('cac') && (
                    <td className="py-2.5 text-right text-indigo-600">
                      {totalNewUsers > 0 ? Math.round(totalSpend / totalNewUsers) : '—'}
                    </td>
                  )}
                  {isVis('cpi') && (
                    <td className="py-2.5 text-right">
                      {totalInstalls > 0 ? Math.round(totalSpend / totalInstalls) : '—'}
                    </td>
                  )}
                  {isVis('dau') && (
                    <td className="py-2.5 text-right">
                      {sortedUnit.length > 0 ? Math.round(sortedUnit.reduce((a, r) => a + r.avgDau, 0) / sortedUnit.length).toLocaleString('ru-RU') : '—'}
                    </td>
                  )}
                  {isVis('avg_dau_7') && (
                    <td className="py-2.5 text-right">
                      {sortedUnit.length > 0 ? Math.round(sortedUnit.reduce((a, r) => a + r.avgDau7, 0) / sortedUnit.length).toLocaleString('ru-RU') : '—'}
                    </td>
                  )}
                  {isVis('avg_dau_14') && (
                    <td className="py-2.5 text-right">
                      {sortedUnit.length > 0 ? Math.round(sortedUnit.reduce((a, r) => a + r.avgDau14, 0) / sortedUnit.length).toLocaleString('ru-RU') : '—'}
                    </td>
                  )}
                  {isVis('max_dau') && (
                    <td className="py-2.5 text-right">
                      {sortedUnit.reduce((a, r) => a + r.maxDau, 0).toLocaleString('ru-RU')}
                    </td>
                  )}
                  {isVis('depth') && (
                    <td className="py-2.5 text-right">
                      {sortedUnit.length > 0
                        ? (sortedUnit.reduce((a, r) => a + r.depth, 0) / sortedUnit.length).toFixed(1)
                        : '—'}
                    </td>
                  )}
                  {isVis('avg_daily_depth') && (
                    <td className="py-2.5 text-right">
                      {sortedUnit.length > 0
                        ? (sortedUnit.reduce((a, r) => a + r.avgDailyDepth, 0) / sortedUnit.length).toFixed(1)
                        : '—'}
                    </td>
                  )}
                  {isVis('cost_dau') && (
                    <td className="py-2.5 text-right">
                      {sortedUnit.reduce((a, r) => a + r.sumDau, 0) > 0
                        ? Math.round(totalSpend / sortedUnit.reduce((a, r) => a + r.sumDau, 0))
                        : '—'}
                    </td>
                  )}
                  {customUnitCols.filter((cc) => isVis(cc.id)).map((cc) => (
                    <td key={cc.id} className="py-2.5" />
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        );
      })()}

      {/* Модалка создания кастомного столбца */}
      {isAddColOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Новый столбец по формуле</h3>
              <button
                type="button"
                onClick={() => setIsAddColOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddCustomCol} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Название столбца
                </label>
                <input
                  type="text"
                  required
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="Например: TC / день"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Формула (например: [tool_calls] / [days] или [dau] / 14)
                </label>
                <input
                  type="text"
                  required
                  value={newColFormula}
                  onChange={(e) => {
                    setNewColFormula(e.target.value);
                    if (formulaError) setFormulaError(null);
                  }}
                  placeholder="[tool_calls] / [days]"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
                {formulaError && (
                  <p className="mt-1 text-xs text-rose-600">{formulaError}</p>
                )}
              </div>
              <div>
                <div className="mb-1.5 text-[11px] font-medium text-slate-500">
                  Нажмите на переменную, чтобы вставить в формулу:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {UNIT_FORMULA_VARS.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => setNewColFormula((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}[${v.key}]`)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                      title={`[${v.key}]`}
                    >
                      {v.label} <span className="font-mono text-slate-400">[{v.key}]</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddColOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Добавить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {colHover && (
        <div
          style={{ left: colHover.x, top: colHover.y - 8, transform: 'translate(-50%, -100%)' }}
          className="pointer-events-none fixed z-[9999] w-64 rounded-lg bg-slate-900 p-2.5 text-left text-[11px] font-normal leading-snug text-white shadow-xl"
        >
          <div className="mb-1 font-semibold text-indigo-300">{colHover.title}</div>
          <div className="text-slate-200">{colHover.desc}</div>
        </div>
      )}

      {ownMktHover && (() => {
        const om = ownMarketingMap[ownMktHover.id];
        return (
          <div
            style={{ left: ownMktHover.x, top: ownMktHover.y - 8, transform: 'translateY(-100%)' }}
            className="pointer-events-none fixed z-[9999] w-80 whitespace-pre-wrap rounded-lg bg-slate-900 p-3 text-left text-[11px] font-normal leading-relaxed text-white shadow-xl"
          >
            <div className="mb-1.5 font-semibold text-amber-300">Собственный маркетинг</div>
            <div className="mb-2 space-y-0.5 text-slate-200">
              <div>
                Реклама программы:{' '}
                <span className="font-semibold text-white">
                  {Math.round(ownMktHover.programSpend).toLocaleString('ru-RU')} ₽
                </span>
              </div>
              <div>
                Собственный маркетинг:{' '}
                <span className="font-semibold text-amber-300">
                  {Math.round(om?.spend_rub || 0).toLocaleString('ru-RU')} ₽
                </span>
              </div>
            </div>
            {(om?.channels?.length || 0) > 0 && (
              <div className="border-t border-slate-700 pt-1.5 space-y-1 text-slate-300">
                {(om?.channels || []).map((ch, idx) => (
                  <div key={idx}>
                    • <span className="text-white">{ch.channel}</span>
                    {ch.budget_rub ? ` — ${ch.budget_rub.toLocaleString('ru-RU')} ₽` : ''}
                    {ch.period ? ` (${ch.period})` : ''}
                    {(ch.result || ch.will_continue) && (
                      <div className="pl-2.5 text-[10px] text-slate-400">
                        {ch.result && <span>Результат: {ch.result}</span>}
                        {ch.result && ch.will_continue && <span> · </span>}
                        {ch.will_continue && <span>Продолжат: {ch.will_continue}</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {taHover && (() => {
        const lbl = (st: string) =>
          st === 'compliant' ? 'Соответствует' : st === 'partial' ? 'Частично соответствует' : st === 'non_compliant' ? 'Не соответствует' : 'Не проверено';
        return (
          <div
            style={{ left: taHover.x, top: taHover.y - 8, transform: 'translateY(-100%)' }}
            className="pointer-events-none fixed z-[9999] w-64 rounded-lg bg-slate-900 p-2.5 text-left text-[11px] font-normal leading-snug text-white shadow-xl"
          >
            <div className="mb-1 font-semibold text-indigo-300">Тех аудит</div>
            <div className="space-y-0.5 text-slate-200">
              <div><span className="font-semibold text-white">DAU:</span> {lbl(taHover.dau)}</div>
              <div><span className="font-semibold text-white">Tool Calls:</span> {lbl(taHover.tc)}</div>
              <div><span className="font-semibold text-white">New Users:</span> {lbl(taHover.nu)}</div>
            </div>
            <div className="mt-1.5 border-t border-slate-700 pt-1 text-[10px] text-slate-400">
              Нажмите на точки, чтобы открыть подробности
            </div>
          </div>
        );
      })()}

      {techAuditModal && (() => {
        const ta = techAuditMap[techAuditModal.id];
        const statusBadge = (st?: string) => {
          if (st === 'compliant') return <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">Соответствует</span>;
          if (st === 'partial') return <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">Частично соответствует</span>;
          if (st === 'non_compliant') return <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-medium text-rose-800">Не соответствует</span>;
          return <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">Не проверено</span>;
        };
        return (
          <div
            onClick={() => setTechAuditModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Тех аудит: {techAuditModal.name} ({techAuditModal.id})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTechAuditModal(null)}
                  className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Закрыть
                </button>
              </div>
              <div className="space-y-4 text-xs">
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-semibold text-slate-900">DAU</span>
                    {statusBadge(ta?.dau_status)}
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed text-slate-700">
                    {ta?.dau_comment || 'Нет комментария'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-semibold text-slate-900">Tool Calls</span>
                    {statusBadge(ta?.tool_calls_status)}
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed text-slate-700">
                    {ta?.tool_calls_comment || 'Нет комментария'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-semibold text-slate-900">New Users</span>
                    {statusBadge(ta?.new_users_status)}
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed text-slate-700">
                    {ta?.new_users_comment || 'Нет комментария'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {detailStartup && (() => {
        const pObj = prodStartups.find((s) => s.id === detailStartup.id);
        const mForS = mktRows.filter((r) => r.startup_id === detailStartup.id);
        const allDates = Array.from(
          new Set([
            ...(pObj?.days || []).map((d) => d.date),
            ...mForS.map((r) => r.date),
          ])
        ).sort((a, b) => b.localeCompare(a));

        return (
          <div
            onClick={() => setDetailStartup(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {detailStartup.name} ({detailStartup.id}) — динамика по дням
                  </h3>
                  <p className="text-xs text-slate-500">
                    Период: {formatDateRu(dateFrom)} — {formatDateRu(dateTo)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailStartup(null)}
                  className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Закрыть
                </button>
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 whitespace-nowrap">
                    <th className="py-2">Дата</th>
                    <th className="py-2 text-right">Расход (₽)</th>
                    <th className="py-2 text-right">New Users</th>
                    <th className="py-2 text-right">Total Users</th>
                    <th className="py-2 text-right">CAC (₽)</th>
                    <th className="py-2 text-right">DAU</th>
                    <th className="py-2 text-right">Tool Calls</th>
                    <th className="py-2 text-right">Глубина</th>
                    <th className="py-2 text-right text-indigo-600">AI DAU</th>
                    <th className="py-2 text-right text-indigo-600">AI New</th>
                    <th className="py-2 text-right text-indigo-600">CAC New</th>
                    <th className="py-2 text-right text-indigo-600">New LLM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {allDates.map((dt) => {
                    const p = pObj?.days.find((d) => d.date === dt);
                    const spend = mForS
                      .filter((r) => r.date === dt)
                      .reduce((a, r) => a + Number(r.spend || 0), 0);
                    const newU = p?.new_users || 0;
                    const dau = p?.dau || 0;
                    const tc = (p?.llm_requests || 0) + (p?.tool_requests || 0);
                    return (
                      <tr key={dt} className="hover:bg-slate-50">
                        <td className="py-1.5">{formatDateRu(dt)}</td>
                        <td className="py-1.5 text-right font-semibold">
                          {Math.round(spend).toLocaleString('ru-RU')}
                        </td>
                        <td className="py-1.5 text-right">{newU}</td>
                        <td className="py-1.5 text-right">{(p?.total_users || 0).toLocaleString('ru-RU')}</td>
                        <td className="py-1.5 text-right text-indigo-600">
                          {newU > 0 ? Math.round(spend / newU) : '—'}
                        </td>
                        <td className="py-1.5 text-right">{dau}</td>
                        <td className="py-1.5 text-right">{tc.toLocaleString('ru-RU')}</td>
                        <td className="py-1.5 text-right">
                          {dau > 0 ? (tc / dau).toFixed(1) : '—'}
                        </td>
                        <td className="py-1.5 text-right text-indigo-700">
                          {p?.new_ai_dau != null ? p.new_ai_dau : '—'}
                        </td>
                        <td className="py-1.5 text-right text-indigo-700">
                          {p?.new_ai_users != null ? p.new_ai_users : '—'}
                        </td>
                        <td className="py-1.5 text-right font-semibold text-indigo-700">
                          {p?.new_ai_users != null && p.new_ai_users > 0 ? Math.round(spend / p.new_ai_users) : '—'}
                        </td>
                        <td className="py-1.5 text-right text-indigo-700">
                          {p?.new_llm_requests != null ? p.new_llm_requests.toLocaleString('ru-RU') : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
