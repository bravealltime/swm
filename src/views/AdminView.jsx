import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck, RefreshCw, Activity, Database, Settings, Bot, PlayCircle, AlertTriangle, CheckCircle2, XCircle,
  Server, Cloud, GitBranch, Megaphone, Wrench, Radio, Lock, ExternalLink, Save, Loader2, Clock, Users, Zap, Trophy, ShieldOff, Trash2,
  Crown, CreditCard, UserCheck, Search, Ticket, Download, Copy, Plus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { adminFetch } from '../services/adminClient';
import * as aegisLive from '../services/aegisLive';
import { extractPromoCode, normalizeRewardText, parsePromoInput, QUICK_REWARD_PRESETS } from '../utils/promoCodeParser';

const card = 'rounded-2xl border border-white/[0.08] bg-[#0a0f19]/80';
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : '-');
const ago = (iso) => {
  if (!iso) return '-';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'เมื่อกี้';
  if (m < 60) return `${m} นาทีที่แล้ว`;
  if (m < 60 * 48) return `${Math.round(m / 60)} ชม.ที่แล้ว`;
  return `${Math.round(m / 1440)} วันที่แล้ว`;
};
const kb = (b) => (b ? `${(b / 1024).toFixed(0)} KB` : '-');

const TABS = [
  { id: 'overview', label: 'ภาพรวม', icon: Activity },
  { id: 'vip', label: 'สมาชิก VIP & การเงิน', icon: Crown },
  { id: 'cloud', label: 'คลาวด์ไอดีผู้เล่น', icon: Cloud },
  { id: 'ai', label: 'โค้ช AI', icon: Bot },
  { id: 'data', label: 'ข้อมูล', icon: Database },
  { id: 'settings', label: 'ตั้งค่าเว็บ', icon: Settings },
  { id: 'guilds', label: 'อันดับกิลด์', icon: Trophy },
  { id: 'jobs', label: 'งานอัตโนมัติ', icon: PlayCircle },
  { id: 'live', label: 'ข้อมูลสด & โค้ด', icon: Radio },
];

function Dot({ ok, warn }) {
  return <span className={`inline-block w-2.5 h-2.5 rounded-full ${ok ? 'bg-emerald-400' : warn ? 'bg-amber-400' : 'bg-rose-400'} shadow-[0_0_8px_currentColor]`} />;
}

function Stat({ label, value, sub, tone = 'text-white' }) {
  return (
    <div className={`${card} p-4`}>
      <div className="text-[11px] text-slate-400 font-semibold">{label}</div>
      <div className={`text-2xl font-black mt-1 ${tone}`}>{value}</div>
      {sub && <div className="text-[11px] text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

function Health({ icon: Icon, title, ok, warn, lines = [], action }) {
  return (
    <div className={`${card} p-4 flex items-start gap-3`}>
      <div className={`p-2 rounded-xl border shrink-0 ${ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : warn ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}><Icon className="w-4 h-4" /></div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-bold text-white flex items-center gap-2"><Dot ok={ok} warn={warn} /> {title}</div>
        <ul className="text-xs text-slate-400 mt-1 space-y-0.5">{lines.filter(Boolean).map((l, i) => <li key={i} className="truncate">{l}</li>)}</ul>
        {action}
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] cursor-pointer">
      <div><div className="text-sm text-white font-semibold">{label}</div>{hint && <div className="text-[11px] text-slate-500">{hint}</div>}</div>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={`w-11 h-6 rounded-full relative transition-colors shrink-0 cursor-pointer ${checked ? 'bg-emerald-500' : 'bg-slate-600'}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  );
}

export default function AdminView({ onNavigate, onOpenAuth }) {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState('overview');
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(null); // { status, message }

  const load = useCallback(async () => {
    setBusy(true); setError(''); setDenied(null);
    try {
      setStatus(await adminFetch('status'));
    } catch (err) {
      if (err.status === 401 || err.status === 403 || err.status === 503) setDenied({ status: err.status, message: err.message });
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { if (!authLoading) load(); }, [authLoading, user?.id, load]);

  if (authLoading) return <div className="py-24 text-center text-slate-400"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>;

  if (denied || (!user && !status)) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center justify-center"><Lock className="w-7 h-7" /></div>
        <h1 className="text-2xl font-black text-white">หลังบ้าน SWM</h1>
        <p className="text-sm text-slate-400">{denied?.message || 'ต้องเข้าสู่ระบบด้วยบัญชีผู้ดูแลก่อน'}</p>
        {denied?.status === 403 && (
          <div className="text-left text-xs text-slate-300 bg-white/[0.03] border border-white/10 rounded-xl p-4">
            ผู้ดูแลคือ <code className="text-amber-300">pedictu@gmail.com</code> (เพิ่มคนอื่นได้ด้วย <code>ADMIN_EMAILS</code> ใน Vercel) — เข้าสู่ระบบด้วยอีเมลนั้นแล้วลองใหม่
          </div>
        )}
        <div className="flex items-center justify-center gap-2">
          {!user && <button onClick={() => onOpenAuth?.()} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold cursor-pointer">เข้าสู่ระบบ</button>}
          <button onClick={load} className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 text-sm font-bold cursor-pointer flex items-center gap-2"><RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} /> ลองใหม่</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-[1500px] mx-auto pb-16 animate-in fade-in duration-300">
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-r from-[#1a1330] via-[#0b0f1c] to-[#070b12] p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-fuchsia-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-2xl bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-300"><ShieldCheck className="w-6 h-6" /></div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">หลังบ้าน <span className="bg-gradient-to-r from-fuchsia-300 to-amber-200 bg-clip-text text-transparent">SWM Control</span></h1>
              <p className="text-sm text-slate-400 mt-1">ผู้ดูแล {status?.admin?.email} • ตรวจสถานะระบบ AI ข้อมูล ผู้ใช้ ตั้งค่าประกาศ และสั่งงานอัตโนมัติจากที่เดียว</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500">อัปเดต {status ? fmtTime(status.now) : '-'}</span>
            <button onClick={load} disabled={busy} className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 text-xs font-bold cursor-pointer flex items-center gap-1.5"><RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} /> รีเฟรช</button>
          </div>
        </div>
      </div>

      {error && <div role="alert" className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/5 text-xs text-rose-200 flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {error}</div>}

      <div role="tablist" className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[#0a0f19]/80 border border-white/[0.08]">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer ${tab === t.id ? 'bg-fuchsia-600 text-white shadow-lg' : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'}`}>
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {!status ? (
        <div className="py-16 text-center text-slate-400"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>
      ) : (
        <>
          {tab === 'overview' && <Overview status={status} onTab={setTab} />}
          {tab === 'vip' && <VipPanel />}
          {tab === 'cloud' && <CloudPanel />}
          {tab === 'ai' && <AiPanel status={status} />}
          {tab === 'data' && <DataPanel status={status} onNavigate={onNavigate} />}
          {tab === 'settings' && <SettingsPanel status={status} onSaved={load} />}
          {tab === 'guilds' && <GuildRankingsPanel />}
          {tab === 'jobs' && <JobsPanel status={status} />}
          {tab === 'live' && <LivePanel />}
        </>
      )}
    </div>
  );
}

function Overview({ status, onTab }) {
  const { ai, supabase, data, deploy, github, settings } = status;
  const s = ai.stats?.last24h;
  const live = aegisLive.getState();
  const playersAge = data.players?.fetchedAt ? (new Date(status.now).getTime() - new Date(data.players.fetchedAt).getTime()) / 3600000 : null;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="คำถาม AI (24 ชม.)" value={s ? s.calls : '-'} sub={s ? `ผิดพลาด ${s.errors} • เฉลี่ย ${(s.avgMs / 1000).toFixed(1)} วิ` : ai.stats?.error === 'TABLE_MISSING' ? 'ยังไม่ได้สร้างตาราง ai_logs' : ai.stats?.error || ''} tone="text-amber-300" />
        <Stat label="ผู้ใช้ที่ถาม AI (24 ชม.)" value={s ? s.users : '-'} sub="เฉพาะที่เข้าสู่ระบบ" tone="text-cyan-300" />
        <Stat label="ผู้เล่น RTA ในระบบ" value={data.players?.players?.toLocaleString?.() || '-'} sub={data.players?.fetchedAt ? `ดึงเมื่อ ${ago(data.players.fetchedAt)}` : '-'} tone="text-emerald-300" />
        <Stat label="มอนสเตอร์ / สกิลแปลไทย" value={`${data.monsters?.count || 0} / ${data.skills?.translated || 0}`} sub={`รูปในเครื่อง ${data.monsters?.localPortraits || 0} • ไม่มีรูป ${data.monsters?.withoutArt || 0}`} tone="text-fuchsia-300" />
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        <Health icon={CreditCard} title="Stripe & PromptPay Gateway" ok={true}
          lines={['ระบบรับชำระเงินออนไลน์ PromptPay Dynamic QR & บัตรเครดิต', 'ตรวจจับยอดและปลดล็อก VIP อัตโนมัติ 24 ชม.', 'VIP Member ฿99 / Guild Master ฿249']}
          action={<button onClick={() => onTab('vip')} className="mt-2 text-[11px] text-amber-300 hover:text-white cursor-pointer">จัดการสมาชิก VIP & การเงิน →</button>} />
        <Health icon={Bot} title="โค้ช AI" ok={ai.configured && settings.features?.ai !== false} warn={ai.configured && settings.features?.ai === false}
          lines={[ai.configured ? `โมเดล ${ai.model} @ ${ai.baseHost}` : 'ยังไม่ได้ตั้งค่า AI_BASE_URL / AI_MODEL / AI_API_KEY', settings.features?.ai === false ? 'ปิดใช้งานโดยผู้ดูแล' : 'เปิดใช้งาน', s ? `24 ชม.: ${s.calls} ครั้ง, ผิดพลาด ${s.errors}` : '']}
          action={<button onClick={() => onTab('ai')} className="mt-2 text-[11px] text-amber-300 hover:text-white cursor-pointer">ดูรายละเอียด →</button>} />
        <Health icon={Cloud} title="Supabase (บัญชี / ซิงก์ / หลังบ้าน)" ok={supabase.configured && supabase.serviceRole} warn={supabase.configured && !supabase.serviceRole}
          lines={[supabase.host || 'ยังไม่ได้ตั้งค่า', supabase.serviceRole ? 'service role: พร้อม (บันทึกตั้งค่า/ล็อกได้)' : 'ไม่มี SUPABASE_SERVICE_ROLE_KEY — บันทึกตั้งค่าและล็อก AI ไม่ได้', `ที่เก็บตั้งค่า: ${settings._meta?.storage}`]} />
        <Health icon={Database} title="ชุดข้อมูล RTA" ok={playersAge != null && playersAge < 36} warn={playersAge != null && playersAge < 96}
          lines={[`ผู้เล่น ${data.players?.players || 0} • รีเพลย์ ${data.players?.replaysScanned || 0} • ซีซั่น ${data.players?.season || '-'}`, `ดึงล่าสุด ${fmtTime(data.players?.fetchedAt)} (${ago(data.players?.fetchedAt)})`, `เมต้า Guardian ${data.guardianMeta?.monsters || 0} ตัว • สรุปผู้เล่น AI ${data.playerSummaries?.count || 0}`]}
          action={<button onClick={() => onTab('data')} className="mt-2 text-[11px] text-amber-300 hover:text-white cursor-pointer">ดูทั้งหมด →</button>} />
        <Health icon={Server} title="Deploy" ok={deploy.env === 'production'} warn={deploy.env !== 'production'}
          lines={[`${deploy.env}${deploy.commit ? ` • ${deploy.branch}@${deploy.commit}` : ''}`, deploy.message || 'รันจากเครื่อง (dev)', `Node ${deploy.node} • ${deploy.region || 'local'} • อินสแตนซ์ทำงานมา ${Math.round(deploy.uptimeSec / 60)} นาที`]} />
        <Health icon={GitBranch} title="GitHub Actions (อัปเดตข้อมูลรายคืน)" ok={github.configured} warn={!github.configured}
          lines={[`${github.repo} • ${github.workflow}`, github.configured ? 'สั่งรันและดูสถานะได้จากแท็บงานอัตโนมัติ' : 'ใส่ GITHUB_TOKEN เพื่อสั่งรัน/ดูสถานะจากหน้านี้ (ไม่ใส่ก็ยังรันเองทุกคืน)']}
          action={<button onClick={() => onTab('jobs')} className="mt-2 text-[11px] text-amber-300 hover:text-white cursor-pointer">งานอัตโนมัติ →</button>} />
        <Health icon={Radio} title="AegisLink (เครื่องนี้)" ok={live.status === 'live'} warn={live.status !== 'error'}
          lines={[`สถานะ ${live.status}${live.wizard ? ` • ${live.wizard.name} (${live.units} ตัว)` : ''}`, `แพ็กเก็ตกิลด์ ${Object.keys(live.guild?.packets || {}).length} ชนิด • เหตุการณ์ ${live.events}`]} />
      </div>

      {(settings.announcement?.enabled || settings.maintenance?.enabled) && (
        <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 text-xs text-amber-200 flex items-center gap-2">
          <Megaphone className="w-4 h-4" /> {settings.maintenance?.enabled ? 'โหมดปรับปรุงเปิดอยู่ — ผู้ใช้เห็นแบนเนอร์แจ้งเตือน' : `ประกาศบนเว็บ: “${settings.announcement.text}”`}
          <button onClick={() => onTab('settings')} className="ml-auto underline cursor-pointer">แก้ไข</button>
        </div>
      )}
    </div>
  );
}

function AiPanel({ status }) {
  const [logs, setLogs] = useState(null);
  const [ping, setPing] = useState(null);
  const [busy, setBusy] = useState(false);
  const s = status.ai.stats?.last24h;
  const loadLogs = useCallback(async () => {
    try { setLogs(await adminFetch('logs', { query: { limit: 150 } })); } catch (err) { setLogs({ ok: false, error: err.message, rows: [] }); }
  }, []);
  useEffect(() => { loadLogs(); }, [loadLogs]);
  const doPing = async () => {
    setBusy(true);
    try { setPing(await adminFetch('actions', { method: 'POST', body: { action: 'ping-ai' } })); } catch (err) { setPing({ ok: false, error: err.message }); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Stat label="คำถาม 24 ชม." value={s?.calls ?? '-'} tone="text-amber-300" />
        <Stat label="ผิดพลาด" value={s?.errors ?? '-'} tone={s?.errors ? 'text-rose-300' : 'text-emerald-300'} />
        <Stat label="เวลาตอบเฉลี่ย" value={s ? `${(s.avgMs / 1000).toFixed(1)} วิ` : '-'} tone="text-cyan-300" />
        <Stat label="โทเค็นรวม" value={s?.tokens?.toLocaleString?.() ?? '-'} tone="text-fuchsia-300" />
        <Stat label="แยกตามชนิด" value={s ? Object.entries(s.byKind).map(([k, v]) => `${k} ${v}`).join(' • ') || '-' : '-'} tone="text-white text-base" />
      </div>
      <div className={`${card} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="text-sm">
          <div className="font-bold text-white flex items-center gap-2"><Bot className="w-4 h-4 text-amber-300" /> {status.ai.configured ? `${status.ai.model} @ ${status.ai.baseHost}` : 'ยังไม่ได้ตั้งค่า AI'}</div>
          <div className="text-xs text-slate-400 mt-0.5">ทดสอบยิงคำถามสั้น ๆ ไปที่โมเดลเพื่อเช็กว่าคีย์/ปลายทางยังใช้ได้และตอบเร็วแค่ไหน</div>
          {ping && <div className={`text-xs mt-1 ${ping.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{ping.ok ? `ตอบใน ${(ping.ms / 1000).toFixed(1)} วิ (${ping.model}): “${ping.answer}”` : `ล้มเหลว: ${ping.error}`}</div>}
        </div>
        <button onClick={doPing} disabled={busy || !status.ai.configured} className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer flex items-center gap-1.5 shrink-0">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />} ทดสอบโมเดล</button>
      </div>
      <QuotaPanel />
      <div className={`${card} overflow-hidden`}>
        <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
          <div className="text-sm font-bold text-white flex items-center gap-2"><Clock className="w-4 h-4 text-slate-400" /> คำถามล่าสุด</div>
          <button onClick={loadLogs} className="text-[11px] text-slate-400 hover:text-white cursor-pointer flex items-center gap-1"><RefreshCw className="w-3 h-3" /> โหลดใหม่</button>
        </div>
        {!logs ? <div className="p-6 text-center text-slate-400 text-sm">กำลังโหลด…</div>
          : !logs.ok ? <div className="p-4 text-xs text-amber-200">{logs.error === 'TABLE_MISSING' ? 'ยังไม่ได้สร้างตาราง ai_logs — รันไฟล์ supabase/admin_schema.sql ใน Supabase SQL Editor แล้วคำถามใหม่จะถูกบันทึกอัตโนมัติ' : logs.error}</div>
          : logs.rows.length === 0 ? <div className="p-6 text-center text-slate-400 text-sm">ยังไม่มีบันทึก</div>
          : (
            <div className="overflow-x-auto">
              {logs.geo === false && <div className="px-4 py-2 text-[11px] text-amber-200 bg-amber-500/5 border-b border-amber-500/20">ตาราง ai_logs ยังไม่มีคอลัมน์ IP/ประเทศ — รัน <code className="text-white">supabase/admin_schema.sql</code> อีกครั้งใน SQL Editor (เพิ่มคอลัมน์ให้อัตโนมัติ) แล้วคำถามใหม่จะบันทึก IP และประเทศ</div>}
              <table className="w-full text-xs">
                <thead className="bg-white/[0.03] text-slate-400"><tr><th className="text-left px-3 py-2">เวลา</th><th className="text-left px-3 py-2">ชนิด</th><th className="text-left px-3 py-2">คำถาม</th><th className="text-left px-3 py-2">ผล</th><th className="text-right px-3 py-2">วินาที</th><th className="text-right px-3 py-2">โทเค็น</th><th className="text-left px-3 py-2">ผู้ใช้</th><th className="text-left px-3 py-2">IP</th><th className="text-left px-3 py-2">ประเทศ</th></tr></thead>
                <tbody>
                  {logs.rows.map((r) => (
                    <tr key={r.id} className="border-t border-white/[0.05] align-top">
                      <td className="px-3 py-2 whitespace-nowrap text-slate-400">{fmtTime(r.created_at)}</td>
                      <td className="px-3 py-2"><span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-200">{r.kind}</span></td>
                      <td className="px-3 py-2 text-slate-200 max-w-[420px]"><div className="line-clamp-2">{r.question || '-'}</div>{r.error && <div className="text-rose-300 mt-0.5">{r.error}</div>}</td>
                      <td className="px-3 py-2">{r.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <XCircle className="w-4 h-4 text-rose-400" />}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-300">{(r.ms / 1000).toFixed(1)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-300">{r.tokens ?? '-'}</td>
                      <td className="px-3 py-2 text-slate-400 font-mono">{r.user_id ? r.user_id.slice(0, 8) : 'anon'}</td>
                      <td className="px-3 py-2 text-slate-400 font-mono whitespace-nowrap" title={r.ip_hash ? `hash ${r.ip_hash}` : ''}>{r.ip || (r.ip_hash ? `#${r.ip_hash.slice(0, 6)}` : '-')}</td>
                      <td className="px-3 py-2 text-slate-300 whitespace-nowrap">{r.country ? `${r.country}${r.city ? ` · ${r.city}` : ''}` : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </div>
  );
}

// --- today's AI quota per account / IP, with resets -----------------------------------------------
function QuotaPanel() {
  const [q, setQ] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const load = useCallback(async () => {
    try { setQ(await adminFetch('ai-quota')); } catch (err) { setQ({ ok: false, error: err.message, users: [], ips: [] }); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const reset = async (target, label) => {
    if (!window.confirm(`รีเซ็ตโควตาของ ${label} ตอนนี้? คำถามที่ถามไปแล้ววันนี้จะไม่ถูกนับ`)) return;
    setBusy(target); setMsg(null);
    try { await adminFetch('ai-quota', { method: 'POST', body: { target } }); setMsg({ ok: true, text: `รีเซ็ต ${label} แล้ว — มีผลกับคำถามถัดไปทันที` }); await load(); }
    catch (err) { setMsg({ ok: false, text: err.message }); }
    finally { setBusy(''); }
  };
  const limit = q?.limit ?? 3;
  const Row = ({ id, label, sub, count, totalToday, resetAt }) => (
    <tr className="border-t border-white/[0.05]">
      <td className="px-3 py-2 text-slate-200">
        <div className="font-semibold text-white truncate max-w-[200px]" title={label}>{label}</div>
        {sub && <div className="text-[10px] text-slate-400 truncate max-w-[200px]">{sub}</div>}
      </td>
      <td className="px-3 py-2 tabular-nums">
        <span className={count >= limit && limit > 0 ? 'text-rose-300 font-bold' : 'text-slate-200'}>
          {count}
        </span>
        <span className="text-slate-500"> / {limit || '∞'}</span>
        {resetAt && (
          <div className="text-[10px] text-emerald-300">
            รีเซ็ตแล้ว {fmtTime(resetAt)}{totalToday !== undefined && totalToday > count ? ` (เดิม ${totalToday})` : ''}
          </div>
        )}
      </td>
      <td className="px-3 py-2 text-right">
        <button
          onClick={() => reset(id, label)}
          disabled={busy === id}
          className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-200 text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          รีเซ็ต
        </button>
      </td>
    </tr>
  );
  return (
    <div className={`${card} overflow-hidden`}>
      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-sm font-bold text-white flex items-center gap-2"><Users className="w-4 h-4 text-cyan-300" /> โควตาวันนี้ (ตั้งแต่ {q?.day ? fmtTime(q.day.start) : '…'})</div>
          <div className="text-[11px] text-slate-400">นับคำตอบที่สำเร็จต่อบัญชีและต่อ IP · แอดมินไม่ถูกนับ · รีเซ็ตแล้วเริ่มนับใหม่ตั้งแต่วินาทีนั้น</div>
          {msg && <div className={`text-xs mt-1 ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</div>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="text-[11px] text-slate-400 hover:text-white cursor-pointer flex items-center gap-1"><RefreshCw className="w-3 h-3" /> โหลดใหม่</button>
          <button onClick={() => reset('all', 'ทุกคน')} disabled={busy === 'all'} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer">รีเซ็ตทุกคนตอนนี้</button>
        </div>
      </div>
      {!q ? <div className="p-6 text-center text-slate-400 text-sm">กำลังโหลด…</div>
        : !q.ok ? <div className="p-4 text-xs text-amber-200">{q.error === 'TABLE_MISSING' ? 'ยังไม่ได้สร้างตาราง ai_logs' : q.error}</div>
        : (q.users.length === 0 && q.ips.length === 0) ? <div className="p-6 text-center text-slate-400 text-sm">ยังไม่มีใครถามวันนี้{q.resets?.all ? ` (รีเซ็ตทุกคนเมื่อ ${fmtTime(q.resets.all)})` : ''}</div>
        : (
          <div className="grid lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
            <table className="w-full text-xs"><thead className="bg-white/[0.03] text-slate-400"><tr><th className="text-left px-3 py-2">บัญชี</th><th className="text-left px-3 py-2">ใช้ไป</th><th className="px-3 py-2"></th></tr></thead>
              <tbody>
                {q.users.map((u) => {
                  const userLabel = u.displayName || u.email?.split('@')[0] || u.userId.slice(0, 8);
                  const subText = [u.email && u.email !== userLabel ? u.email : null, `ล่าสุด ${fmtTime(u.last)}`].filter(Boolean).join(' · ');
                  return (
                    <Row
                      key={u.userId}
                      id={`u:${u.userId}`}
                      label={userLabel}
                      sub={subText}
                      count={u.count}
                      totalToday={u.totalToday}
                      resetAt={u.resetAt}
                    />
                  );
                })}
              </tbody>
            </table>
            <table className="w-full text-xs"><thead className="bg-white/[0.03] text-slate-400"><tr><th className="text-left px-3 py-2">IP</th><th className="text-left px-3 py-2">ใช้ไป</th><th className="px-3 py-2"></th></tr></thead>
              <tbody>
                {q.ips.map((i) => (
                  <Row
                    key={i.ipHash}
                    id={`ip:${i.ipHash}`}
                    label={i.ip || `#${i.ipHash.slice(0, 8)}`}
                    sub={[i.country, `ล่าสุด ${fmtTime(i.last)}`].filter(Boolean).join(' · ')}
                    count={i.count}
                    totalToday={i.totalToday}
                    resetAt={i.resetAt}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  );
}

function DataPanel({ status, onNavigate }) {
  const d = status.data;
  const rows = [
    ['ดัชนีผู้เล่น RTA', `${d.players?.players || 0} คน • ${d.players?.replaysScanned || 0} รีเพลย์ • ${d.matchShards} shards`, d.players?.fetchedAt, d.players?.file],
    ['เมต้า Guardian (เลือก/ชนะ/แบน)', `${d.guardianMeta?.monsters || 0} มอนสเตอร์`, d.guardianMeta?.fetchedAt, d.guardianMeta?.file],
    ['เส้นแบ่งแรงค์ RTA', d.cutoffs?.nowTime ? `ณ ${d.cutoffs.nowTime}` : '-', null, d.cutoffs?.file],
    ['แคตตาล็อกมอนสเตอร์', `${d.monsters?.count || 0} ตัว • รูปในเครื่อง ${d.monsters?.localPortraits || 0} PNG • ไม่มีลิงก์รูป ${d.monsters?.withoutArt || 0}`, null, d.monsters?.file],
    ['แพตช์สมดุลมอนสเตอร์ (SWGT)', `${d.balancePatches?.count || 0} แพตช์ • ล่าสุด #${d.balancePatches?.latestPatchId || '-'} (${d.balancePatches?.latestChanges || 0} รายการ)`, d.balancePatches?.latestDate, d.balancePatches?.file],
    ['สกิล (แปลไทย)', `${d.skills?.translated || 0} / ${d.skills?.count || 0} ตัว`, null, d.skills?.file],
    ['ทีมตั้งรับ 3MDC', `${d.mdc?.count || 0} ทีม`, null, d.mdc?.file],
    ['สรุปแพตช์โดย AI', `${d.patches?.count || 0} แพตช์ • ${d.patches?.model || '-'}`, d.patches?.updatedAt, d.patches?.file],
    ['สรุปผู้เล่นโดย AI', `${d.playerSummaries?.count || 0} คน`, d.playerSummaries?.updatedAt, d.playerSummaries?.file],
  ];
  return (
    <div className="space-y-4">
      <div className={`${card} overflow-hidden`}>
        <table className="w-full text-xs">
          <thead className="bg-white/[0.03] text-slate-400"><tr><th className="text-left px-4 py-2.5">ชุดข้อมูล</th><th className="text-left px-4 py-2.5">ขนาด/จำนวน</th><th className="text-left px-4 py-2.5">อัปเดตข้อมูล</th><th className="text-left px-4 py-2.5">ไฟล์</th></tr></thead>
          <tbody>
            {rows.map(([name, count, at, file]) => (
              <tr key={name} className="border-t border-white/[0.05]">
                <td className="px-4 py-2.5 font-semibold text-white">{name}</td>
                <td className="px-4 py-2.5 text-slate-200">{count}</td>
                <td className="px-4 py-2.5 text-slate-400">{at ? `${fmtTime(at)} (${ago(at)})` : '-'}</td>
                <td className="px-4 py-2.5 text-slate-500 font-mono">{file ? `${kb(file.bytes)} • ${fmtTime(file.modified)}` : 'ไม่พบไฟล์'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid sm:grid-cols-3 gap-3 text-xs">
        {[['guardian', 'อันดับ & เมต้า Guardian', 'เช็กว่าหน้าแสดงข้อมูลล่าสุดถูกต้อง'], ['catalog', 'แคตตาล็อกมอนสเตอร์', 'หารูปที่หายหรือชื่อผิด'], ['balance', 'แพตช์บาลานซ์', 'ตรวจสรุป AI ของแพตช์ล่าสุด']].map(([view, title, hint]) => (
          <button key={view} onClick={() => onNavigate?.(view)} className={`${card} p-3 text-left hover:border-fuchsia-500/40 cursor-pointer`}>
            <div className="font-bold text-white flex items-center gap-1.5">{title} <ExternalLink className="w-3 h-3 text-slate-500" /></div>
            <div className="text-slate-400 mt-0.5">{hint}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function SettingsPanel({ status, onSaved }) {
  const initial = status.settings;
  const [form, setForm] = useState(() => ({ announcement: { ...initial.announcement }, maintenance: { ...initial.maintenance }, features: { ...initial.features }, ai: { requireLogin: true, dailyLimit: 3, ...(initial.ai || {}) } }));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const storage = initial._meta?.storage;
  const canSave = storage === 'supabase';
  const set = (group, key, value) => setForm((f) => ({ ...f, [group]: { ...f[group], [key]: value } }));
  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      await adminFetch('settings', { method: 'PUT', body: form });
      setMsg({ ok: true, text: 'บันทึกแล้ว — มีผลกับผู้ใช้ภายใน ~1 นาที' });
      onSaved?.();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-4">
      {!canSave && (
        <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            {storage === 'missing-table' ? <>ยังไม่ได้สร้างตารางตั้งค่า — เปิด Supabase → SQL Editor แล้วรันไฟล์ <code className="text-white">supabase/admin_schema.sql</code> (ครั้งเดียว) จากนั้นจึงบันทึกได้</>
              : storage === 'no-service-key' ? <>ต้องใส่ <code className="text-white">SUPABASE_SERVICE_ROLE_KEY</code> ใน Vercel เพื่อให้เซิร์ฟเวอร์บันทึกตั้งค่าได้</>
              : <>ที่เก็บตั้งค่า: {storage}</>}
          </div>
        </div>
      )}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={`${card} p-4 space-y-3`}>
          <div className="text-sm font-bold text-white flex items-center gap-2"><Megaphone className="w-4 h-4 text-amber-300" /> ประกาศบนเว็บ</div>
          <Toggle checked={!!form.announcement.enabled} onChange={(v) => set('announcement', 'enabled', v)} label="แสดงแบนเนอร์ประกาศ" hint="แถบข้อความด้านบนทุกหน้า" />
          <input value={form.announcement.text} onChange={(e) => set('announcement', 'text', e.target.value)} maxLength={200} placeholder="ข้อความประกาศ เช่น อัปเดตแพตช์ใหม่แล้ว!" className="w-full bg-[#0d1422] border border-white/10 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none" />
          <div className="flex gap-2">
            <select value={form.announcement.level} onChange={(e) => set('announcement', 'level', e.target.value)} className="bg-[#0d1422] border border-white/10 rounded-xl px-3 py-2 text-sm text-white">
              <option value="info">ข้อมูล (ฟ้า)</option><option value="success">ข่าวดี (เขียว)</option><option value="warning">เตือน (เหลือง)</option>
            </select>
            <input value={form.announcement.link || ''} onChange={(e) => set('announcement', 'link', e.target.value)} placeholder="ลิงก์ในเว็บ (ไม่บังคับ) เช่น /balance" className="flex-1 bg-[#0d1422] border border-white/10 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none" />
          </div>
        </div>
        <div className={`${card} p-4 space-y-3`}>
          <div className="text-sm font-bold text-white flex items-center gap-2"><Wrench className="w-4 h-4 text-rose-300" /> โหมดปรับปรุง</div>
          <Toggle checked={!!form.maintenance.enabled} onChange={(v) => set('maintenance', 'enabled', v)} label="เปิดโหมดปรับปรุง" hint="ผู้ใช้เห็นแบนเนอร์สีแดงทุกหน้า (ยังใช้เว็บได้)" />
          <input value={form.maintenance.message} onChange={(e) => set('maintenance', 'message', e.target.value)} maxLength={200} className="w-full bg-[#0d1422] border border-white/10 focus:border-rose-400 rounded-xl px-3 py-2 text-sm text-white focus:outline-none" />
        </div>
        <div className={`${card} p-4 space-y-2 lg:col-span-2`}>
          <div className="text-sm font-bold text-white flex items-center gap-2"><Settings className="w-4 h-4 text-cyan-300" /> เปิด/ปิดฟีเจอร์</div>
          <div className="grid sm:grid-cols-2 gap-2">
            <Toggle checked={form.features.ai !== false} onChange={(v) => set('features', 'ai', v)} label="โค้ช AI" hint="ปิดแล้วทุกคำถามจะได้ข้อความว่าปิดชั่วคราว (ประหยัดค่า API)" />
            <Toggle checked={form.features.liveLink !== false} onChange={(v) => set('features', 'liveLink', v)} label="AegisLink เรียลไทม์" hint="ซ่อนปุ่มเชื่อมต่อ SWEX ในหน้ากล่องของฉัน" />
            <Toggle checked={form.features.cloudSync !== false} onChange={(v) => set('features', 'cloudSync', v)} label="ซิงก์ข้ามอุปกรณ์" hint="ปุ่มซิงก์ข้ามเครื่องบนแถบเมนู" />
            <Toggle checked={form.features.patchNotes !== false} onChange={(v) => set('features', 'patchNotes', v)} label="สรุปแพตช์ AI" hint="แสดงบทสรุปแพตช์ที่สร้างโดย AI" />
          </div>
        </div>
        <div className={`${card} p-4 space-y-3 lg:col-span-2`}>
          <div className="text-sm font-bold text-white flex items-center gap-2"><Bot className="w-4 h-4 text-amber-300" /> สิทธิ์ใช้โค้ช AI</div>
          <div className="grid sm:grid-cols-2 gap-3 items-start">
            <Toggle checked={form.ai.requireLogin !== false} onChange={(v) => set('ai', 'requireLogin', v)} label="ต้องเข้าสู่ระบบก่อนถาม" hint="ปิดแล้วผู้ใช้ทั่วไปถามได้ (โควตายังนับต่อ IP)" />
            <label className="block text-xs text-slate-300">
              <span className="font-bold text-white">โควตาต่อวัน (คำถาม)</span>
              <span className="block text-[11px] text-slate-400 mb-1.5">นับคำตอบที่สำเร็จต่อบัญชีและต่อ IP ตามวันเวลาไทย · 0 = ไม่จำกัด · แอดมินไม่ถูกจำกัด</span>
              <input type="number" min={0} max={1000} value={form.ai.dailyLimit ?? 3} onChange={(e) => set('ai', 'dailyLimit', Math.max(0, Number(e.target.value) || 0))} className="w-32 bg-[#0d1422] border border-white/10 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white focus:outline-none" />
            </label>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button onClick={save} disabled={saving || !canSave} className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold cursor-pointer flex items-center gap-2">{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} บันทึกการตั้งค่า</button>
        {msg && <span className={`text-xs ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</span>}
        {initial._meta?.updatedAt && <span className="text-[11px] text-slate-500 ml-auto">บันทึกล่าสุด {fmtTime(initial._meta.updatedAt)}</span>}
      </div>
    </div>
  );
}

const KIND_LABEL = { siege: 'Siege', wgb: 'WGB', guild: 'Guild' };

// Every contributor's leaderboard snapshot, and the knobs that decide which one the site shows:
// trusted contributors always win, blocked ones are ignored (see api/_lib/guildRankings.js).
function GuildRankingsPanel() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);

  const load = useCallback(async () => {
    try { setData(await adminFetch('guild-rankings')); } catch (err) { setData({ ok: false, error: err.message }); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (op, snap) => {
    const label = { trust: 'เชื่อถือ', untrust: 'เลิกเชื่อถือ', block: 'บล็อก', unblock: 'เลิกบล็อก', delete: 'ลบ snapshot' }[op];
    if ((op === 'block' || op === 'delete') && !window.confirm(`${label} — ${op === 'block' ? 'ทุก snapshot ของผู้ส่งนี้จะหายจากหน้าอันดับ และส่งใหม่ไม่ได้' : 'ลบแถวนี้ออกจากฐานข้อมูล'} ยืนยัน?`)) return;
    setBusy(snap.id + op); setMsg(null);
    try {
      await adminFetch('guild-rankings', { method: 'POST', body: { op, contributor: snap.contributor, id: snap.id } });
      setMsg({ ok: true, text: `${label}แล้ว` });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy('');
    }
  };

  const btn = 'px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-50 border';
  return (
    <div className="space-y-4">
      <div className="p-3 rounded-xl border border-white/10 bg-white/[0.03] text-xs text-slate-300 leading-relaxed">
        ผู้ส่งแต่ละคนมี snapshot ของตัวเองต่อเซิร์ฟเวอร์+โหมด ไม่มีใครเขียนทับของคนอื่นได้ หน้าอันดับจะแสดง: snapshot ล่าสุดจากผู้ส่งที่<span className="text-emerald-300">เชื่อถือ</span> → ถ้าไม่มี ใช้ตัวที่มีผู้ส่งอีกคนเห็นตรงกัน (top-10 ซ้ำ ≥ 60%) → ถ้าไม่มี ใช้ตัวล่าสุดพร้อมป้าย “ยังไม่ยืนยัน” ผู้ส่งที่<span className="text-rose-300">ถูกบล็อก</span>จะถูกตัดออกทั้งหมด (แอดมินถูกนับว่าเชื่อถือโดยอัตโนมัติเมื่อแชร์ครั้งแรก)
      </div>

      {msg && <div className={`text-xs ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</div>}

      {!data ? <div className="p-6 text-center text-slate-400 text-sm">กำลังโหลด…</div>
        : !data.ok ? <div className="p-4 text-xs text-amber-200">{data.error === 'TABLE_MISSING' ? 'ยังไม่ได้สร้างตาราง guild_rankings — รัน supabase/admin_schema.sql' : data.error}</div>
        : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Stat label="snapshot ทั้งหมด" value={data.snapshots.length} tone="text-amber-300" />
              <Stat label="กระดานที่แสดงอยู่" value={data.boards.length} sub={data.boards.filter((b) => !b.verified).length ? `${data.boards.filter((b) => !b.verified).length} ยังไม่ยืนยัน` : 'ยืนยันครบ'} tone="text-cyan-300" />
              <Stat label="ผู้ส่งที่เชื่อถือ" value={data.trusted.length} tone="text-emerald-300" />
              <Stat label="ผู้ส่งที่บล็อก" value={data.blocked.length} tone={data.blocked.length ? 'text-rose-300' : 'text-white'} />
            </div>

            <div className={`${card} overflow-hidden`}>
              <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                <div className="text-sm font-bold text-white flex items-center gap-2"><Trophy className="w-4 h-4 text-amber-300" /> snapshot จากผู้เล่น</div>
                <button onClick={load} className="text-[11px] text-slate-400 hover:text-white cursor-pointer flex items-center gap-1"><RefreshCw className="w-3 h-3" /> โหลดใหม่</button>
              </div>
              {data.snapshots.length === 0 ? <div className="p-6 text-center text-slate-400 text-sm">ยังไม่มีใครแชร์อันดับ — เปิดหน้าอันดับในเกมขณะเชื่อมต่อ AegisLink</div> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-white/[0.03] text-slate-400"><tr><th className="text-left px-3 py-2">อัปเดต</th><th className="text-left px-3 py-2">เซิร์ฟ / โหมด</th><th className="text-left px-3 py-2">ผู้ส่ง</th><th className="text-left px-3 py-2">กิลด์ top 3</th><th className="text-right px-3 py-2">แถว</th><th className="text-left px-3 py-2">สถานะ</th><th className="text-right px-3 py-2">จัดการ</th></tr></thead>
                    <tbody>
                      {data.snapshots.map((s) => {
                        const shown = data.boards.find((b) => b.server === s.server && b.kind === s.kind && b.updatedAt === s.updatedAt);
                        return (
                          <tr key={s.id} className={`border-t border-white/[0.05] align-top ${s.blocked ? 'opacity-50' : ''}`}>
                            <td className="px-3 py-2 whitespace-nowrap text-slate-400">{fmtTime(s.updatedAt)}<div className="text-slate-600">{ago(s.updatedAt)}</div></td>
                            <td className="px-3 py-2 whitespace-nowrap text-white font-bold">{s.server} • {KIND_LABEL[s.kind] || s.kind}</td>
                            <td className="px-3 py-2"><span className="font-mono text-slate-300">{s.contributor?.slice(0, 8)}</span>{s.note && <div className="text-slate-500 truncate max-w-[180px]">{s.note}</div>}</td>
                            <td className="px-3 py-2 text-slate-300">{s.top.join(', ') || '-'}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-slate-300">{s.rowCount}</td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {s.blocked ? <span className="text-rose-300">บล็อก</span> : s.trusted ? <span className="text-emerald-300">เชื่อถือ</span> : <span className="text-slate-400">ทั่วไป</span>}
                              {shown && <div className={shown.verified ? 'text-emerald-400' : 'text-amber-300'}>{shown.verified ? `แสดงอยู่ ✓ (${shown.sources} แหล่ง)` : 'แสดงอยู่ • ยังไม่ยืนยัน'}</div>}
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap space-x-1">
                              <button onClick={() => act(s.trusted ? 'untrust' : 'trust', s)} disabled={Boolean(busy) || s.blocked} className={`${btn} ${s.trusted ? 'border-white/10 text-slate-300 hover:text-white' : 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10'}`}>{s.trusted ? 'เลิกเชื่อถือ' : 'เชื่อถือ'}</button>
                              <button onClick={() => act(s.blocked ? 'unblock' : 'block', s)} disabled={Boolean(busy)} className={`${btn} ${s.blocked ? 'border-white/10 text-slate-300 hover:text-white' : 'border-rose-500/40 text-rose-300 hover:bg-rose-500/10'}`}><ShieldOff className="w-3 h-3 inline -mt-0.5" /> {s.blocked ? 'เลิกบล็อก' : 'บล็อก'}</button>
                              <button onClick={() => act('delete', s)} disabled={Boolean(busy)} className={`${btn} border-white/10 text-slate-400 hover:text-rose-300`}><Trash2 className="w-3 h-3 inline -mt-0.5" /> ลบ</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
    </div>
  );
}

// --- live data: what the hourly job publishes + redeem-code moderation ------------------------------
function LivePanel() {
  const [live, setLive] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const [newCode, setNewCode] = useState('');
  const [newRewards, setNewRewards] = useState('');
  const [rewardsById, setRewardsById] = useState({});

  const load = useCallback(async () => {
    try { setLive(await adminFetch('live-data')); } catch (err) { setLive({ ok: false, error: err.message, rows: [] }); }
    try { setPending(await adminFetch('code-submissions', { query: { status: 'pending' } })); } catch (err) { setPending({ ok: false, error: err.message, rows: [] }); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (key, fn) => {
    setBusy(key); setMsg(null);
    try { const r = await fn(); setMsg({ ok: true, text: r?.message || 'เรียบร้อย' }); await load(); }
    catch (err) { setMsg({ ok: false, text: err.message }); }
    finally { setBusy(''); }
  };
  const refreshLive = () => run('refresh', () => adminFetch('actions', { method: 'POST', body: { action: 'refresh-live' } }));
  const resolve = (id, op) => run(`sub-${id}`, () => adminFetch('code-submissions', { method: 'POST', body: { id, op, rewards: rewardsById[id] || '' } }));
  const handleCodeChange = (val) => {
    if (val.includes('/') || val.includes(':') || val.includes('-') || val.includes('withhive') || val.includes('swq')) {
      const parsed = parsePromoInput(val);
      if (parsed.code) {
        setNewCode(parsed.code);
        if (parsed.rewardsText && !newRewards) {
          setNewRewards(parsed.rewardsText);
        }
        return;
      }
    }
    setNewCode(val);
  };

  const handleCodePaste = (e) => {
    const text = e.clipboardData?.getData('text') || '';
    if (text.includes('withhive.me') || text.includes('swq.jp') || text.includes('/313/')) {
      e.preventDefault();
      const parsed = parsePromoInput(text);
      if (parsed.code) {
        setNewCode(parsed.code);
        if (parsed.rewardsText) {
          setNewRewards(parsed.rewardsText);
        }
      }
    }
  };

  const addPresetReward = (presetText) => {
    setNewRewards((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return presetText;
      if (trimmed.includes(presetText)) return trimmed;
      return `${trimmed}, ${presetText}`;
    });
  };

  const addCode = async (e) => {
    e.preventDefault();
    const code = extractPromoCode(newCode);
    if (!code) return;
    const cleanRewards = normalizeRewardText(newRewards) || newRewards.trim();
    await run('add', async () => {
      const cur = await adminFetch('live-data', { query: { key: 'codes' } }).catch(() => null);
      const codes = Array.isArray(cur?.value?.codes) ? cur.value.codes.filter((c) => extractPromoCode(c.code) !== code) : [];
      codes.unshift({
        id: `code-${code.toLowerCase()}`,
        code,
        dateAdded: new Date().toISOString().slice(0, 10),
        expiry: 'มีผลใช้งานอยู่',
        status: 'active',
        rewardsText: cleanRewards,
        rewards: [],
        redeemUrl: `http://withhive.me/313/${code}`
      });
      await adminFetch('live-data', { method: 'POST', body: { key: 'codes', value: { codes, updatedAt: new Date().toISOString() } } });
      setNewCode(''); setNewRewards('');
      return { message: `โค้ด ${code} ขึ้นเว็บแล้ว` };
    });
  };
  const removeCode = (code) => run(`rm-${code}`, async () => {
    const cleanTarget = extractPromoCode(code);
    const cur = await adminFetch('live-data', { query: { key: 'codes' } });
    const codes = (cur?.value?.codes || []).filter((c) => c.code !== code && extractPromoCode(c.code) !== cleanTarget);
    await adminFetch('live-data', { method: 'POST', body: { key: 'codes', value: { codes, updatedAt: new Date().toISOString() } } });
    return { message: `ลบโค้ด ${cleanTarget || code} แล้ว` };
  });
  const [codesDoc, setCodesDoc] = useState(null);
  useEffect(() => { adminFetch('live-data', { query: { key: 'codes' } }).then(setCodesDoc).catch(() => setCodesDoc(null)); }, [live]);

  const tableMissing = live && !live.ok && live.error === 'TABLE_MISSING';
  return (
    <div className="space-y-4">
      {tableMissing && (
        <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>ยังไม่มีตาราง <code className="text-white">live_data</code> — รัน <code className="text-white">supabase/admin_schema.sql</code> ใน SQL Editor ครั้งเดียว แล้วใส่ secret <code className="text-white">SUPABASE_URL</code> + <code className="text-white">SUPABASE_SERVICE_ROLE_KEY</code> ใน GitHub Actions</div>
        </div>
      )}
      <div className={`${card} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="text-sm">
          <div className="font-bold text-white flex items-center gap-2"><Radio className="w-4 h-4 text-emerald-300" /> ข้อมูลสด (อัปเดตโดยไม่ต้อง deploy)</div>
          <div className="text-xs text-slate-400 mt-0.5">งานรายชั่วโมงเขียน tier list / เมต้า / cutoff ลงที่นี่ หน้าเว็บอ่านจาก <code>/api/live/&lt;key&gt;</code> และแท็บที่เปิดอยู่รับการเปลี่ยนแปลงทันที</div>
          {msg && <div className={`text-xs mt-1 ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</div>}
        </div>
        <button onClick={refreshLive} disabled={busy === 'refresh'} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5 shrink-0">{busy === 'refresh' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} รีเฟรชข้อมูลสดตอนนี้</button>
      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="px-4 py-3 border-b border-white/[0.06] text-sm font-bold text-white flex items-center gap-2"><Database className="w-4 h-4 text-slate-400" /> เอกสารที่อยู่บนเว็บตอนนี้</div>
        {!live ? <div className="p-6 text-center text-slate-400 text-sm">กำลังโหลด…</div>
          : !live.ok ? <div className="p-4 text-xs text-amber-200">{tableMissing ? 'ยังไม่มีตาราง' : live.error}</div>
          : live.rows.length === 0 ? <div className="p-6 text-center text-slate-400 text-sm">ยังไม่มีข้อมูล — กด "รีเฟรชข้อมูลสดตอนนี้" หรือรอรอบชั่วโมง</div>
          : (
            <table className="w-full text-xs">
              <thead className="bg-white/[0.03] text-slate-400"><tr><th className="text-left px-3 py-2">key</th><th className="text-left px-3 py-2">อัปเดตล่าสุด</th><th className="text-left px-3 py-2">โดย</th></tr></thead>
              <tbody>{live.rows.map((r) => (
                <tr key={r.key} className="border-t border-white/[0.05]"><td className="px-3 py-2 font-mono text-slate-200">{r.key}</td><td className="px-3 py-2 text-slate-300">{fmtTime(r.updated_at)} <span className="text-slate-500">({ago(r.updated_at)})</span></td><td className="px-3 py-2 text-slate-400">{r.updated_by || '-'}</td></tr>
              ))}</tbody>
            </table>
          )}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className={`${card} p-4 space-y-3`}>
          <div className="text-sm font-bold text-white flex items-center gap-2"><Zap className="w-4 h-4 text-amber-300" /> เพิ่มโค้ดแจกไอเทม (ขึ้นเว็บทันที)</div>
          <div className="text-xs text-slate-400">💡 วางลิงก์ WithHive (เช่น <code>http://withhive.me/313/S38L3GENDLEGGO</code>) หรือข้อความโพสต์ ระบบจะตัดรหัสและของรางวัลให้อัตโนมัติ</div>
          <form onSubmit={addCode} className="space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={newCode}
                onChange={(e) => handleCodeChange(e.target.value)}
                onPaste={handleCodePaste}
                placeholder="วางลิงก์ WithHive หรือพิมพ์โค้ด"
                className="flex-1 bg-[#0d1422] border border-white/10 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white font-mono uppercase placeholder-slate-500 focus:outline-none"
              />
              <input
                value={newRewards}
                onChange={(e) => setNewRewards(e.target.value)}
                placeholder="ของรางวัล เช่น Energy x100, Scroll x5"
                className="flex-1 bg-[#0d1422] border border-white/10 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy === 'add'}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
              >
                {busy === 'add' ? '…' : 'เพิ่ม'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
              <span className="text-slate-400 mr-0.5">เลือกรางวัลคลิกเดียว:</span>
              {QUICK_REWARD_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => addPresetReward(p.text)}
                  className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-amber-400/20 text-slate-300 hover:text-amber-200 border border-white/[0.08] transition-colors cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </form>
          <div className="space-y-1 max-h-72 overflow-y-auto">
            {(codesDoc?.value?.codes || []).map((c) => {
              const displayCode = extractPromoCode(c.code) || c.code;
              return (
                <div key={c.code} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] text-xs">
                  <span className="font-mono font-bold text-emerald-300">{displayCode}</span>
                  <span className="text-slate-400 truncate flex-1">{c.rewardsText || (c.rewards || []).map((r) => `${r.name} x${r.amount}`).join(', ') || '(ไม่มีของรางวัล)'}</span>
                  <span className="text-slate-500 shrink-0">{c.dateAdded}</span>
                  <button onClick={() => removeCode(c.code)} disabled={busy === `rm-${c.code}`} className="p-1 rounded text-slate-500 hover:text-rose-300 cursor-pointer" title="ลบออกจากเว็บ"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              );
            })}
            {codesDoc && !(codesDoc.value?.codes || []).length && <div className="text-xs text-slate-500">ยังไม่มีโค้ดบนเว็บ — รัน <code>node scripts/publish_live_data.mjs codes-seed</code> หรือเพิ่มด้านบน</div>}
          </div>
        </div>
        <div className={`${card} p-4 space-y-3`}>
          <div className="text-sm font-bold text-white flex items-center gap-2"><Users className="w-4 h-4 text-cyan-300" /> โค้ดที่ผู้ใช้ส่งมา รอตรวจ {pending?.rows?.length ? `(${pending.rows.length})` : ''}</div>
          {!pending ? <div className="text-xs text-slate-400">กำลังโหลด…</div>
            : !pending.ok ? <div className="text-xs text-amber-200">{pending.error === 'TABLE_MISSING' ? 'ยังไม่มีตาราง code_submissions (รัน admin_schema.sql)' : pending.error}</div>
            : pending.rows.length === 0 ? <div className="text-xs text-slate-500">ไม่มีรายการรอตรวจ</div>
            : pending.rows.map((s) => (
              <div key={s.id} className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs"><span className="font-mono font-bold text-white">{s.code}</span><span className="text-slate-500">{fmtTime(s.created_at)}</span></div>
                {s.note && <div className="text-[11px] text-slate-400">หมายเหตุผู้ส่ง: {s.note}</div>}
                <div className="flex gap-2">
                  <input value={rewardsById[s.id] ?? s.note ?? ''} onChange={(e) => setRewardsById((m) => ({ ...m, [s.id]: e.target.value }))} placeholder="ของรางวัล (แสดงบนเว็บ)" className="flex-1 bg-[#0d1422] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400" />
                  <button onClick={() => resolve(s.id, 'approve')} disabled={busy === `sub-${s.id}`} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer">อนุมัติ</button>
                  <button onClick={() => resolve(s.id, 'reject')} disabled={busy === `sub-${s.id}`} className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 text-xs font-bold cursor-pointer">ปฏิเสธ</button>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

function JobsPanel({ status }) {
  const [runs, setRuns] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const gh = status.github;
  const loadRuns = useCallback(async () => {
    if (!gh.configured) return;
    try { setRuns(await adminFetch('runs')); } catch (err) { setRuns({ ok: false, error: err.message }); }
  }, [gh.configured]);
  useEffect(() => { loadRuns(); }, [loadRuns]);
  const dispatch = async () => {
    if (!window.confirm('สั่งรันอัปเดตข้อมูล RTA ตอนนี้? ใช้เวลาราว 15–40 นาที และจะ commit + deploy อัตโนมัติ')) return;
    setBusy(true); setMsg(null);
    try { const r = await adminFetch('actions', { method: 'POST', body: { action: 'refresh-data', pages: 30 } }); setMsg({ ok: true, text: r.message }); setTimeout(loadRuns, 4000); }
    catch (err) { setMsg({ ok: false, text: err.message }); }
    finally { setBusy(false); }
  };
  const tone = (r) => (r.status !== 'completed' ? 'text-amber-300' : r.conclusion === 'success' ? 'text-emerald-300' : 'text-rose-300');
  return (
    <div className="space-y-4">
      <div className={`${card} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="text-sm">
          <div className="font-bold text-white flex items-center gap-2"><GitBranch className="w-4 h-4 text-cyan-300" /> อัปเดตข้อมูลเกม + RTA + สรุป AI (ทุกคืน 03:00)</div>
          <div className="text-xs text-slate-400 mt-0.5">GitHub Actions: สแกนแพตช์/มอนสเตอร์/รูปใหม่ → ดึง RTA/รีเพลย์ → สร้างสรุป AI → commit → Vercel deploy • {gh.repo}</div>
          {msg && <div className={`text-xs mt-1 ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</div>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a href={`https://github.com/${gh.repo}/actions`} target="_blank" rel="noreferrer" className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 text-xs font-bold flex items-center gap-1.5"><ExternalLink className="w-3.5 h-3.5" /> เปิดใน GitHub</a>
          <button onClick={dispatch} disabled={busy || !gh.configured} className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlayCircle className="w-4 h-4" />} สั่งรันตอนนี้</button>
        </div>
      </div>
      {!gh.configured ? (
        <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 text-xs text-amber-200">ใส่ <code className="text-white">GITHUB_TOKEN</code> (fine-grained token ของ repo นี้ สิทธิ์ Actions: Read and write) ใน Vercel เพื่อสั่งรันและดูสถานะจากหน้านี้ — งานยังรันเองทุกคืนอยู่แล้ว</div>
      ) : !runs ? <div className="text-sm text-slate-400">กำลังโหลดประวัติ…</div>
        : !runs.ok ? <div className="text-xs text-rose-300">{runs.error}</div>
        : (
          <div className={`${card} overflow-hidden`}>
            <table className="w-full text-xs">
              <thead className="bg-white/[0.03] text-slate-400"><tr><th className="text-left px-4 py-2.5">เริ่ม</th><th className="text-left px-4 py-2.5">สถานะ</th><th className="text-left px-4 py-2.5">เรียกโดย</th><th className="text-left px-4 py-2.5">รายละเอียด</th></tr></thead>
              <tbody>
                {runs.runs.map((r) => (
                  <tr key={r.id} className="border-t border-white/[0.05]">
                    <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">{fmtTime(r.createdAt)}</td>
                    <td className={`px-4 py-2.5 font-bold ${tone(r)}`}>{r.status === 'completed' ? (r.conclusion === 'success' ? 'สำเร็จ' : `ล้มเหลว (${r.conclusion})`) : r.status}</td>
                    <td className="px-4 py-2.5 text-slate-400">{r.event === 'schedule' ? 'ตารางเวลา' : r.event === 'workflow_dispatch' ? 'สั่งเอง' : r.event}</td>
                    <td className="px-4 py-2.5"><a href={r.url} target="_blank" rel="noreferrer" className="text-cyan-300 hover:underline">{r.title || 'ดูใน GitHub'}</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      <div className={`${card} p-4 text-xs text-slate-400 space-y-1`}>
        <div className="font-bold text-white flex items-center gap-2"><Users className="w-4 h-4 text-slate-400" /> เช็กลิสต์ดูแลรายสัปดาห์</div>
        <ul className="list-disc pl-5 space-y-0.5">
          <li>ข้อมูล RTA ต้องไม่เก่ากว่า 36 ชม. (ภาพรวม → ชุดข้อมูล เป็นสีเขียว)</li>
          <li>คำถาม AI ผิดพลาดควรต่ำกว่า 5% — ถ้าสูง ลอง “ทดสอบโมเดล” และดูข้อความผิดพลาดในแท็บโค้ช AI</li>
          <li>ตรวจว่า Vercel env (AI_*, SUPABASE_*, ADMIN_EMAILS) ยังครบหลังหมุนคีย์</li>
          <li>เมื่อมีแพตช์ใหม่: สั่งรันงานอัตโนมัติ แล้วเปิดประกาศบนเว็บ</li>
        </ul>
      </div>
    </div>
  );
}

// ================= VIP & PAYMENTS PANEL =================
function VipPanel() {
  const [payments, setPayments] = useState(null);
  const [vipUsers, setVipUsers] = useState([]);
  const [vipCodes, setVipCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [manualEmail, setManualEmail] = useState('');
  const [manualTier, setManualTier] = useState('vip');
  const [manualDuration, setManualDuration] = useState(30);
  const [busyAction, setBusyAction] = useState(false);
  const [msg, setMsg] = useState(null);
  const [searchUser, setSearchUser] = useState('');
  const [txFilter, setTxFilter] = useState('all');

  // VIP Promo Code Form State
  const [newCodeName, setNewCodeName] = useState('');
  const [newCodeDays, setNewCodeDays] = useState(3);
  const [newCodeMaxUses, setNewCodeMaxUses] = useState(50);
  const [copiedCode, setCopiedCode] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, usersRes, codesRes] = await Promise.all([
        adminFetch('payments').catch(() => ({ ok: false, transactions: [] })),
        adminFetch('vip-users').catch(() => ({ ok: false, users: [] })),
        adminFetch('vip-codes').catch(() => ({ ok: false, codes: [] })),
      ]);
      setPayments(payRes);
      setVipUsers(usersRes.users || []);
      setVipCodes(codesRes.codes || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGrant = async (e) => {
    e?.preventDefault();
    if (!manualEmail.trim()) {
      setMsg({ ok: false, text: 'กรุณากรอกอีเมลหรือ User ID ของลูกค้า' });
      return;
    }
    setBusyAction(true);
    setMsg(null);
    try {
      const res = await adminFetch('grant-vip', {
        method: 'POST',
        body: {
          email: manualEmail.trim(),
          tier: manualTier,
          durationDays: Number(manualDuration),
        },
      });
      if (res.ok) {
        setMsg({ ok: true, text: `✨ มอบสิทธิ์ ${manualTier.toUpperCase()} ให้กับ "${manualEmail}" เรียบร้อยแล้ว!` });
        setManualEmail('');
        loadData();
      } else {
        setMsg({ ok: false, text: res.error || 'มอบสิทธิ์ไม่สำเร็จ' });
      }
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleRevoke = async (userId, email) => {
    if (!window.confirm(`ต้องการระงับสิทธิ์ VIP ของ "${email || userId}" ใช่หรือไม่?`)) return;
    setBusyAction(true);
    setMsg(null);
    try {
      const res = await adminFetch('revoke-vip', {
        method: 'POST',
        body: { userId, email },
      });
      if (res.ok) {
        setMsg({ ok: true, text: `ระงับสิทธิ์ของ ${email || userId} เรียบร้อยแล้ว` });
        loadData();
      } else {
        setMsg({ ok: false, text: res.error || 'ระงับสิทธิ์ไม่สำเร็จ' });
      }
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveCode = async (e) => {
    e?.preventDefault();
    if (!newCodeName.trim()) {
      setMsg({ ok: false, text: 'กรุณากรอกรหัสโค้ด เช่น VIP3DAY' });
      return;
    }
    setBusyAction(true);
    setMsg(null);
    try {
      const res = await adminFetch('save-vip-code', {
        method: 'POST',
        body: {
          code: newCodeName.trim(),
          days: Number(newCodeDays) || 3,
          maxUses: Number(newCodeMaxUses) || 0,
          active: true,
        },
      });
      if (res.ok) {
        setMsg({ ok: true, text: `✨ สร้างโค้ด "${newCodeName.toUpperCase()}" (${newCodeDays} วัน) เรียบร้อยแล้ว!` });
        setNewCodeName('');
        loadData();
      } else {
        setMsg({ ok: false, text: res.error || 'สร้างโค้ดไม่สำเร็จ' });
      }
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleCode = async (codeItem) => {
    setBusyAction(true);
    try {
      await adminFetch('save-vip-code', {
        method: 'POST',
        body: {
          ...codeItem,
          active: !codeItem.active,
        },
      });
      loadData();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteCode = async (codeStr) => {
    if (!window.confirm(`ต้องการลบโค้ด "${codeStr}" ใช่หรือไม่?`)) return;
    setBusyAction(true);
    try {
      await adminFetch('delete-vip-code', {
        method: 'POST',
        body: { code: codeStr },
      });
      setMsg({ ok: true, text: `ลบโค้ด "${codeStr}" เรียบร้อยแล้ว` });
      loadData();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyCode = (codeStr) => {
    navigator.clipboard?.writeText(codeStr);
    setCopiedCode(codeStr);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const exportTransactionsCsv = () => {
    if (!transactions.length) return;
    const headers = ['ID', 'Date', 'Method', 'Customer', 'Tier', 'Amount_THB', 'Status'];
    const rows = transactions.map((t) => [
      t.id,
      t.createdAt ? new Date(t.createdAt).toISOString() : '',
      t.method,
      t.customerEmail,
      t.tier,
      t.amount,
      t.status,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swm-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportVipUsersCsv = () => {
    if (!vipUsers.length) return;
    const headers = ['User_ID', 'Email', 'Name', 'Tier', 'Is_VIP', 'Expires_At'];
    const rows = vipUsers.map((u) => [
      u.id,
      u.email,
      u.name,
      u.tier,
      u.isVip ? 'YES' : 'NO',
      u.vipExpiresAt ? new Date(u.vipExpiresAt).toISOString() : (u.isVip ? 'LIFETIME' : ''),
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swm-vip-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredUsers = vipUsers.filter((u) => {
    const q = searchUser.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email?.toLowerCase().includes(q) ||
      u.name?.toLowerCase().includes(q) ||
      u.id?.toLowerCase().includes(q)
    );
  });

  const transactions = (payments?.transactions || []).filter((tx) => {
    if (txFilter === 'succeeded') return tx.status === 'succeeded';
    if (txFilter === 'pending') return tx.status !== 'succeeded';
    return true;
  });

  const totalRev = payments?.totalRevenueThb || 0;
  const activeVipCount = vipUsers.filter((u) => u.isVip).length;

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Top Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat
          label="ยอดรายได้รวม (Stripe)"
          value={`฿${totalRev.toLocaleString()}`}
          sub="PromptPay & บัตรเครดิต"
          tone="text-amber-300"
        />
        <Stat
          label="สมาชิก VIP ทั้งหมด"
          value={`${activeVipCount} คน`}
          sub="สิทธิ์ Active ในระบบ"
          tone="text-emerald-300"
        />
        <Stat
          label="รายการชำระสำเร็จ"
          value={`${payments?.successfulCount || 0} / ${payments?.totalCount || 0}`}
          sub="รายการที่ลูกค้าสแกน/จ่ายแล้ว"
          tone="text-cyan-300"
        />
        <Stat
          label="สถานะ Gateway"
          value="PromptPay พร้อม"
          sub="ตรวจจับยอดอัตโนมัติ 24 ชม."
          tone="text-fuchsia-300"
        />
      </div>

      {msg && (
        <div
          className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
            msg.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
        </div>
      )}

      {/* Manual Grant Section */}
      <div className={`${card} p-5 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-bold text-white">มอบสิทธิ์สมาชิก VIP ด้วยตนเอง (Manual Grant)</h3>
          </div>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
            สำหรับลูกค้าโอนตรง / แจ้งสลิป / แจกรางวัล
          </span>
        </div>

        <form onSubmit={handleGrant} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="text-[11px] text-slate-400 block mb-1">อีเมลผู้ใช้ หรือ User ID:</label>
            <input
              type="text"
              value={manualEmail}
              onChange={(e) => setManualEmail(e.target.value)}
              placeholder="เช่น user@gmail.com หรือ uuid"
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">ระดับสิทธิ์ (Tier):</label>
            <select
              value={manualTier}
              onChange={(e) => setManualTier(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-400"
            >
              <option value="vip">👑 SWM VIP Member (฿99)</option>
              <option value="guild">🏰 Guild Master & Pro (฿249)</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">ระยะเวลาสิทธิ์:</label>
            <div className="flex items-center gap-2">
              <select
                value={manualDuration}
                onChange={(e) => setManualDuration(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-400"
              >
                <option value={30}>30 วัน (1 เดือน)</option>
                <option value={90}>90 วัน (3 เดือน)</option>
                <option value={365}>365 วัน (1 ปี)</option>
                <option value={-1}>ตลอดชีพ (Lifetime)</option>
              </select>

              <button
                type="submit"
                disabled={busyAction}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs shrink-0 cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-md shadow-amber-500/20"
              >
                {busyAction ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                <span>มอบสิทธิ์</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* VIP Trial Codes Management */}
      <div className={`${card} p-5 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Ticket className="w-4 h-4 text-amber-400" />
              <span>โค้ดแลกสิทธิ์ VIP ทดลองใช้ฟรี (VIP Trial Codes)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              สร้างโค้ดสำหรับแจกในกลุ่ม Facebook / Discord ให้ผู้เล่นทดลองใช้ฟังก์ชัน VIP
            </p>
          </div>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
            {vipCodes.length} โค้ดในระบบ
          </span>
        </div>

        {/* Create Code Form */}
        <form onSubmit={handleSaveCode} className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06]">
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">รหัสโค้ด (Code):</label>
            <input
              type="text"
              value={newCodeName}
              onChange={(e) => setNewCodeName(e.target.value.toUpperCase())}
              placeholder="เช่น VIP3DAY, TRIAL7"
              className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-white text-xs font-mono font-bold uppercase placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">ระยะเวลา (วัน):</label>
            <input
              type="number"
              min={1}
              max={365}
              value={newCodeDays}
              onChange={(e) => setNewCodeDays(Number(e.target.value) || 1)}
              className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">จำกัดสิทธิ์ (0 = ไม่จำกัด):</label>
            <input
              type="number"
              min={0}
              max={10000}
              value={newCodeMaxUses}
              onChange={(e) => setNewCodeMaxUses(Number(e.target.value) || 0)}
              className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={busyAction || !newCodeName.trim()}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/10"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>สร้างโค้ดใหม่</span>
            </button>
          </div>
        </form>

        {/* Existing Codes Table */}
        {vipCodes.length === 0 ? (
          <div className="py-4 text-center text-xs text-slate-500">ยังไม่มีโค้ดทดลองใช้ในระบบ</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-white/[0.02] text-slate-400 border-b border-white/[0.06]">
                <tr>
                  <th className="text-left px-3 py-2">รหัสโค้ด</th>
                  <th className="text-center px-3 py-2">ระยะเวลา</th>
                  <th className="text-center px-3 py-2">ใช้ไปแล้ว / สิทธิ์ทั้งหมด</th>
                  <th className="text-center px-3 py-2">สถานะ</th>
                  <th className="text-right px-3 py-2">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {vipCodes.map((c) => (
                  <tr key={c.code} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-2 font-mono font-bold text-amber-300">
                      <div className="flex items-center gap-1.5">
                        <span>{c.code}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(c.code)}
                          title="คัดลอกโค้ด"
                          className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        {copiedCode === c.code && (
                          <span className="text-[10px] text-emerald-400">คัดลอกแล้ว!</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-center text-white">{c.days} วัน</td>
                    <td className="px-3 py-2 text-center text-slate-300">
                      {c.usedCount || 0} / {c.maxUses > 0 ? `${c.maxUses} คน` : 'ไม่จำกัด'}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleCode(c)}
                        disabled={busyAction}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                          c.active
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-700 text-slate-400'
                        }`}
                      >
                        {c.active ? 'เปิดใช้งาน ✓' : 'ปิดใช้งาน ✕'}
                      </button>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteCode(c.code)}
                        disabled={busyAction}
                        className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                        title="ลบโค้ด"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Transactions Feed */}
      <div className={`${card} p-5 space-y-3`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-cyan-400" />
              <span>รายการชำระเงินล่าสุด (Stripe & PromptPay)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              ตรวจจับการสแกน QR พร้อมเพย์ และบัตรเครดิตแบบเรียลไทม์
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={exportTransactionsCsv}
              disabled={transactions.length === 0}
              className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="ส่งออกประวัติรายการชำระเงินเป็นไฟล์ CSV"
            >
              <Download className="w-3 h-3 text-cyan-400" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => setTxFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                txFilter === 'all' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              ทั้งหมด
            </button>
            <button
              onClick={() => setTxFilter('succeeded')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                txFilter === 'succeeded' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              สำเร็จ
            </button>
            <button
              onClick={() => setTxFilter('pending')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                txFilter === 'pending' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              รอดำเนินการ
            </button>
            <button
              onClick={loadData}
              disabled={loading}
              className="p-1.5 rounded-lg bg-white/[0.05] text-slate-300 hover:text-white cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">ยังไม่มีรายการชำระเงิน</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-white/[0.02] text-slate-400 border-b border-white/[0.06]">
                <tr>
                  <th className="text-left px-3 py-2.5">วันเวลา</th>
                  <th className="text-left px-3 py-2.5">ช่องทาง</th>
                  <th className="text-left px-3 py-2.5">ลูกค้า</th>
                  <th className="text-left px-3 py-2.5">แพ็กเกจ</th>
                  <th className="text-right px-3 py-2.5">ยอดเงิน</th>
                  <th className="text-center px-3 py-2.5">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-2.5 text-slate-300 whitespace-nowrap">{fmtTime(tx.createdAt)}</td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                        {tx.method === 'promptpay' ? '📱 พร้อมเพย์' : '💳 บัตรเครดิต'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-300 font-mono">{tx.customerEmail}</td>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-white">
                        {tx.tier === 'guild' ? 'Guild Master (฿249)' : 'VIP Member (฿99)'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-black text-amber-400">฿{tx.amount.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-center">
                      {tx.status === 'succeeded' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" /> ชำระสำเร็จ
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">
                          <Clock className="w-3 h-3" /> รอลูกค้าสแกน
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* User Directory & VIP Status */}
      <div className={`${card} p-5 space-y-3`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              <span>รายชื่อบัญชีผู้ใช้ & สิทธิ์ VIP ({vipUsers.length} บัญชี)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              ตรวจเช็กสิทธิ์ VIP และจัดการมอบ/ยกเลิกสิทธิ์รายบุคคล
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={exportVipUsersCsv}
              disabled={vipUsers.length === 0}
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
              title="ส่งออกรายชื่อสมาชิก VIP ทั้งหมดเป็นไฟล์ CSV"
            >
              <Download className="w-3 h-3 text-emerald-400" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchUser}
                onChange={(e) => setSearchUser(e.target.value)}
                placeholder="ค้นหาอีเมล หรือชื่อ..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-white/[0.02] text-slate-400 border-b border-white/[0.06]">
              <tr>
                <th className="text-left px-3 py-2.5">อีเมล / บัญชี</th>
                <th className="text-left px-3 py-2.5">ชื่อแสดง</th>
                <th className="text-center px-3 py-2.5">สถานะสมาชิก</th>
                <th className="text-left px-3 py-2.5">วันหมดอายุ</th>
                <th className="text-right px-3 py-2.5">จัดการสิทธิ์</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="px-3 py-2.5 text-white font-mono">{u.email || u.id}</td>
                  <td className="px-3 py-2.5 text-slate-300">{u.name || '-'}</td>
                  <td className="px-3 py-2.5 text-center">
                    {u.tier === 'guild' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/30">
                        🏰 Guild Pro
                      </span>
                    ) : u.isVip ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">
                        👑 VIP Member
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500">บุคคลทั่วไป</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-slate-400">
                    {u.vipExpiresAt ? fmtTime(u.vipExpiresAt) : u.isVip ? 'ตลอดชีพ / Auto-renew' : '-'}
                  </td>
                  <td className="px-3 py-2.5 text-right space-x-1.5">
                    {u.isVip ? (
                      <button
                        onClick={() => handleRevoke(u.id, u.email)}
                        disabled={busyAction}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-semibold cursor-pointer"
                      >
                        ยกเลิกสิทธิ์
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setManualEmail(u.email || u.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-semibold cursor-pointer"
                      >
                        + ให้สิทธิ์ VIP
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ================= CLOUD SYNC PROFILES PANEL =================
function CloudPanel() {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deletingFile, setDeletingFile] = useState(null);
  const [msg, setMsg] = useState(null);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('cloud-profiles');
      setProfiles(res.profiles || []);
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const handleDelete = async (filename) => {
    if (!window.confirm(`ต้องการลบไฟล์ "${filename}" บน Cloud Storage ใช่หรือไม่?`)) return;
    setDeletingFile(filename);
    try {
      const res = await adminFetch('delete-cloud-profile', {
        method: 'POST',
        body: { filename },
      });
      if (res.ok) {
        setMsg({ ok: true, text: `ลบไฟล์ "${filename}" เรียบร้อยแล้ว` });
        loadProfiles();
      } else {
        setMsg({ ok: false, text: res.error || 'ลบไฟล์ไม่สำเร็จ' });
      }
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setDeletingFile(null);
    }
  };

  const filtered = profiles.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.name?.toLowerCase().includes(q) || p.filename?.toLowerCase().includes(q);
  });

  const totalBytes = profiles.reduce((acc, p) => acc + (p.sizeBytes || 0), 0);

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <Stat
          label="ไอดีบน Cloud ทั้งหมด"
          value={`${profiles.length} ไอดี`}
          sub="อัปโหลดผ่าน Cloud Profile Sync"
          tone="text-cyan-300"
        />
        <Stat
          label="ขนาดพื้นที่ที่ใช้"
          value={kb(totalBytes)}
          sub="Supabase Storage Bucket: swm-cloud"
          tone="text-emerald-300"
        />
        <Stat
          label="ระบบ CDN ทั่วโลก"
          value="ออนไลน์ 24/7"
          sub="เปิดบนมือถือได้โดยไม่ต้องเปิดคอม"
          tone="text-fuchsia-300"
        />
      </div>

      {msg && (
        <div
          className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
            msg.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
        </div>
      )}

      <div className={`${card} p-5 space-y-3`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Cloud className="w-4 h-4 text-cyan-400" />
              <span>รายการไฟล์โปรไฟล์ SWEX บนคลาวด์ ({filtered.length} รายการ)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              ไฟล์ที่ผู้เล่นซิงค์ไว้เพื่อเปิดดูผ่านมือถือหรือเน็ตนอกบ้าน
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อไอดี..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <button
              onClick={loadProfiles}
              disabled={loading}
              className="p-2 rounded-xl bg-white/[0.05] text-slate-300 hover:text-white cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">ไม่พบข้อมูลไฟล์โปรไฟล์</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-white/[0.02] text-slate-400 border-b border-white/[0.06]">
                <tr>
                  <th className="text-left px-3 py-2.5">ชื่อไอดี / Passkey</th>
                  <th className="text-left px-3 py-2.5">ชื่อไฟล์</th>
                  <th className="text-right px-3 py-2.5">ขนาดไฟล์</th>
                  <th className="text-left px-3 py-2.5">อัปเดตล่าสุด</th>
                  <th className="text-right px-3 py-2.5">เครื่องมือ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filtered.map((p) => {
                  const publicUrl = `https://cpcuyhfjnbpjvfdedspa.supabase.co/storage/v1/object/public/swm-cloud/profiles/${p.filename}`;
                  return (
                    <tr key={p.filename} className="hover:bg-white/[0.02]">
                      <td className="px-3 py-2.5 font-bold text-cyan-300 font-mono">{p.name}</td>
                      <td className="px-3 py-2.5 text-slate-400 font-mono text-[11px]">{p.filename}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-300">{kb(p.sizeBytes)}</td>
                      <td className="px-3 py-2.5 text-slate-400">{ago(p.updatedAt)}</td>
                      <td className="px-3 py-2.5 text-right space-x-2">
                        <a
                          href={publicUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" /> ดู JSON
                        </a>
                        <button
                          onClick={() => handleDelete(p.filename)}
                          disabled={deletingFile === p.filename}
                          className="px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-[11px] font-semibold cursor-pointer"
                        >
                          {deletingFile === p.filename ? 'กำลังลบ...' : 'ลบ'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

