/**
 * Automated Game Update Synchronizer (SWGT Balance Patches + SWARFARM Monsters/Skills + Portraits)
 *
 * Automatically discovers and updates:
 *  1. Latest balance patches from swgt.io -> src/data/balancePatches.json & balancePatchDetails.json
 *  2. New/updated awakened monsters & CloudFront/SWARFARM portraits -> src/data/allMonsters.json & public/images/monsters/
 *  3. Monster skills & base stats for new monsters -> src/data/monsterSkillsData.json (+ shards & arena traits)
 *  4. Optional AI Thai patch summaries -> src/data/balancePatchAi.json
 *  5. Optional live_data publish -> Supabase (when --publish is passed)
 *
 * Usage:
 *   node scripts/sync_game_updates.mjs                # full sync (patches + monsters + images + shards + AI)
 *   node scripts/sync_game_updates.mjs --dry-run      # scan and report only, do not write files
 *   node scripts/sync_game_updates.mjs --patches-only
 *   node scripts/sync_game_updates.mjs --monsters-only
 *   node scripts/sync_game_updates.mjs --skip-images
 *   node scripts/sync_game_updates.mjs --skip-ai
 *   node scripts/sync_game_updates.mjs --publish
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildSkillShards } from './build_skill_shards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const hasFlag = (f) => args.includes(f);
const argVal = (prefix, fallback) => {
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
};

const DRY_RUN = hasFlag('--dry-run');
const FORCE = hasFlag('--force');
const PATCHES_ONLY = hasFlag('--patches-only');
const MONSTERS_ONLY = hasFlag('--monsters-only');
const SKIP_IMAGES = hasFlag('--skip-images');
const SKIP_AI = hasFlag('--skip-ai');
const PUBLISH = hasFlag('--publish');
const MIN_PATCH_ID = Number(argVal('--min-patch=', '88')) || 88;

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SWM-AutoSync/2.0';
const CDN_MONSTERS = 'https://do9d4mpqk497d.cloudfront.net/common/images/monsters36/';
const CDN_SKILLS = 'https://do9d4mpqk497d.cloudfront.net/common/images/skills/';
const CDN_LEADERS = 'https://do9d4mpqk497d.cloudfront.net/common/images/leader_skills36/';
const SWARFARM_MONSTER_IMG = 'https://swarfarm.com/static/herders/images/monsters/';

function loadEnvFile() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

async function fetchWithRetry(url, { as = 'text', timeoutMs = 20000, retries = 2 } = {}) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: as === 'json' ? 'application/json' : 'text/html,application/xhtml+xml,*/*',
        },
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      if (as === 'json') return await res.json();
      if (as === 'buffer') return Buffer.from(await res.arrayBuffer());
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (i < retries) await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

// ===========================================================================
// 1. SWGT BALANCE PATCHES SYNC
// ===========================================================================
function decodeHtmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/&#12539;/g, '・')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function translateChangeType(ct) {
  if (!ct) return 'ปรับสมดุลทั่วไป';
  const clean = decodeHtmlEntities(ct);
  const lower = clean.toLowerCase();
  if (lower.includes('percentage')) return 'ปรับเปอร์เซ็นต์/ตัวคูณ';
  if (lower.includes('damage')) return 'ปรับดาเมจ';
  if (lower.includes('cooldown')) return 'ปรับคูลดาวน์สกิล';
  if (lower.includes('effect added') || lower.includes('add')) return 'เพิ่มเอฟเฟกต์ใหม่';
  if (lower.includes('effect removed') || lower.includes('remove')) return 'นำเอฟเฟกต์ออก';
  if (lower.includes('skill change') || lower.includes('rework')) return 'ยกเครื่องกลไกสกิล';
  if (lower.includes('value')) return 'ปรับเปลี่ยนค่าสถานะ';
  return clean;
}

function classifyImpact(card, badgeClass = '') {
  if (badgeClass.includes('--negative')) return 'nerf';
  const text = `${card.preview} ${card.officialText} ${card.changeType}`.toLowerCase();

  if (card.valueChanges && card.valueChanges.length > 0) {
    const vc = card.valueChanges[0];
    const oldNum = parseFloat(vc.oldValue);
    const newNum = parseFloat(vc.newValue);
    if (!Number.isNaN(oldNum) && !Number.isNaN(newNum)) {
      if (text.includes('cooldown') || text.includes('cooltime')) {
        return newNum < oldNum ? 'buff' : 'nerf';
      }
      if (text.includes('decreased by') && newNum > oldNum) return 'nerf';
      if (newNum > oldNum) return 'buff';
      if (newNum < oldNum) return 'nerf';
    }
  }

  if (
    text.includes('decreased by') ||
    text.includes('reduced by') ||
    text.includes('cooldown increased') ||
    text.includes('cooltime increased') ||
    text.includes('turn increased') ||
    text.includes('weakened') ||
    text.includes('effect removed')
  ) {
    return 'nerf';
  }
  if (
    text.includes('increased by') ||
    text.includes('damage increased') ||
    text.includes('cooldown decreased') ||
    text.includes('cooltime decreased') ||
    text.includes('turn decreased') ||
    text.includes('effect added') ||
    text.includes('strengthened') ||
    text.includes('additionally') ||
    text.includes('new effect')
  ) {
    return 'buff';
  }
  if (badgeClass.includes('--positive')) return 'buff';
  return 'adjustment';
}

function parsePatchListHtml(html) {
  const entries = [];
  const trRegex = /<tr[\s\S]*?<\/tr>/gi;
  let m;
  while ((m = trRegex.exec(html)) !== null) {
    const row = m[0];
    const idMatch = row.match(/balancePatchID=(\d+)/);
    if (!idMatch) continue;
    const patchId = Number(idMatch[1]);
    const tds = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((td) =>
      decodeHtmlEntities(td[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    );
    // Expected columns: [date, monstersCount, skillCount, daysSincePrevious, View] or [View, date, ...]
    const dateIdx = tds.findIndex((t) => /[A-Za-z]+\s+\d{1,2},\s+\d{4}/.test(t));
    if (dateIdx < 0) continue;
    const date = tds[dateIdx];
    const nums = tds.slice(dateIdx + 1).filter((t) => /^\d+$/.test(t));
    entries.push({
      patchId,
      date,
      monstersCount: nums[0] || '0',
      skillCount: nums[1] || '0',
      daysSincePrevious: nums[2] || '0',
      link: `https://swgt.io/controllers/balancePatch/specific?balancePatchID=${patchId}`,
    });
  }
  const dedup = new Map();
  for (const e of entries) dedup.set(e.patchId, e);
  return [...dedup.values()]
    .sort((a, b) => b.patchId - a.patchId)
    .map((e, idx) => ({
      id: idx + 1,
      date: e.date,
      monstersCount: e.monstersCount,
      skillCount: e.skillCount,
      daysSincePrevious: e.daysSincePrevious,
      link: e.link,
      _patchId: e.patchId,
    }));
}

function parsePatchCardsHtml(html, patchId) {
  const cards = [];
  const cardRegex = /<div class="balance-patch-card"([\s\S]*?)(?=<div class="balance-patch-card"|<div class="container-fluid footer"|<\/body>|$)/g;
  let match;
  let index = 0;
  while ((match = cardRegex.exec(html)) !== null) {
    const cardContent = match[0];

    const monsterImgMatch =
      cardContent.match(/<img[^>]*src="([^"]+)"[^>]*class="[^"]*balance-patch-monster-img/) ||
      cardContent.match(/<img[^>]*class="[^"]*balance-patch-monster-img[^"]*"[^>]*src="([^"]+)"/);
    const monsterNameMatch = cardContent.match(/class="balance-patch-monster-name">([^<]+)<\/div>/);
    const elementMatch = cardContent.match(/class="balance-patch-element"[\s\S]*?<span>([^<]+)<\/span>/);

    const skillBadgeMatch = cardContent.match(/class="balance-patch-skill-badge[^"]*">([^<]+)<\/div>/);
    const skillImgMatch =
      cardContent.match(/<img[^>]*src="([^"]+)"[^>]*class="[^"]*balance-patch-skill-img/) ||
      cardContent.match(/<img[^>]*class="[^"]*balance-patch-skill-img[^"]*"[^>]*src="([^"]+)"/);
    const skillNameMatch = cardContent.match(/class="balance-patch-skill-name">([^<]+)<\/div>/);

    const badgeMatch = cardContent.match(/class="(balance-patch-badge[^"]*)">([^<]+)<\/span>/);

    let preview = '';
    const previewMatch = cardContent.match(/class="balance-patch-change-preview">([\s\S]*?)<\/div>/);
    if (previewMatch) {
      preview = previewMatch[1]
        .replace(/<i class="fas fa-long-arrow(?:-alt)?-right"><\/i>/g, ' ➔ ')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .trim();
    }

    let officialText = '';
    const officialMatch = cardContent.match(/class="[^"]*balance-patch-official-text[^"]*">([\s\S]*?)<\/div>/);
    if (officialMatch) {
      officialText = officialMatch[1]
        .replace(/<i class="fas fa-long-arrow(?:-alt)?-right"><\/i>/g, ' ➔ ')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .trim();
    }

    const valueChanges = [];
    const valRegex = /<span class="balance-patch-old-value">([\s\S]*?)<\/span>[\s\S]*?<span class="balance-patch-new-value">([\s\S]*?)<\/span>/g;
    let valMatch;
    while ((valMatch = valRegex.exec(cardContent)) !== null) {
      valueChanges.push({
        oldValue: decodeHtmlEntities(valMatch[1].replace(/<[^>]+>/g, '').trim()),
        newValue: decodeHtmlEntities(valMatch[2].replace(/<[^>]+>/g, '').trim()),
      });
    }

    const changeType = decodeHtmlEntities(badgeMatch ? badgeMatch[2].trim() : '');
    const badgeClass = badgeMatch ? badgeMatch[1] : '';

    const card = {
      id: `${patchId}-${++index}`,
      patchId: Number(patchId),
      monsterName: decodeHtmlEntities(monsterNameMatch ? monsterNameMatch[1].trim() : 'Unknown'),
      element: decodeHtmlEntities(elementMatch ? elementMatch[1].trim() : 'Unknown'),
      monsterImg: monsterImgMatch ? monsterImgMatch[1] : '',
      skillName: decodeHtmlEntities(skillNameMatch ? skillNameMatch[1].trim() : ''),
      skillBadge: decodeHtmlEntities(skillBadgeMatch ? skillBadgeMatch[1].trim() : ''),
      skillImg: skillImgMatch ? skillImgMatch[1] : '',
      changeType,
      changeTypeTh: translateChangeType(changeType),
      preview: decodeHtmlEntities(preview || officialText),
      officialText: decodeHtmlEntities(officialText || preview),
      valueChanges,
    };
    card.impact = classifyImpact(card, badgeClass);
    cards.push(card);
  }
  return cards;
}

async function syncBalancePatches() {
  console.log('\n[1/4] 🔄 ตรวจสอบแพตช์สมดุลล่าสุดจาก SWGT...');
  const patchesFile = path.join(ROOT, 'src/data/balancePatches.json');
  const detailsFile = path.join(ROOT, 'src/data/balancePatchDetails.json');

  const existingPatches = fs.existsSync(patchesFile) ? JSON.parse(fs.readFileSync(patchesFile, 'utf8')) : [];
  const existingDetails = fs.existsSync(detailsFile) ? JSON.parse(fs.readFileSync(detailsFile, 'utf8')) : {};

  const listHtml = await fetchWithRetry('https://swgt.io/controllers/balancePatch/list');
  const remoteList = parsePatchListHtml(listHtml);
  if (remoteList.length === 0) {
    console.warn('  ⚠️ ไม่พบรายการแพตช์จาก SWGT (รูปแบบหน้าเว็บอาจเปลี่ยน)');
    return { patchesUpdated: false, detailsUpdated: false, changedIds: [] };
  }

  const latestRemote = remoteList[0];
  console.log(`  📡 SWGT มีทั้งหมด ${remoteList.length} แพตช์ (ล่าสุด: ID #${latestRemote._patchId} วันที่ ${latestRemote.date}, ${latestRemote.monstersCount} ตัว / ${latestRemote.skillCount} สกิล)`);

  const nextDetails = { ...existingDetails };
  const changedIds = [];

  const targetPatches = remoteList.filter((p) => p._patchId >= MIN_PATCH_ID || String(p._patchId) in existingDetails);
  for (const p of targetPatches) {
    const pid = String(p._patchId);
    const localCards = existingDetails[pid];
    const expectedCount = Number(p.skillCount) || 0;
    const needsFetch = FORCE || !Array.isArray(localCards) || localCards.length === 0 || (expectedCount > 0 && localCards.length !== expectedCount);
    if (!needsFetch) continue;

    console.log(`  ⬇️ ดึงรายละเอียดแพตช์ #${pid} (${p.date}: ในเครื่องมี ${localCards?.length || 0} / SWGT มี ${expectedCount})...`);
    const html = await fetchWithRetry(p.link);
    const cards = parsePatchCardsHtml(html, p._patchId);
    if (cards.length > 0) {
      nextDetails[pid] = cards;
      changedIds.push(pid);
      console.log(`     ✅ แกะข้อมูลแพตช์ #${pid} สำเร็จ: ${cards.length} รายการ`);
    } else {
      console.warn(`     ⚠️ แพตช์ #${pid} ไม่พบการ์ดใน HTML`);
    }
    await new Promise((r) => setTimeout(r, 400));
  }

  const cleanRemoteList = remoteList.map(({ _patchId, ...rest }) => rest);
  const patchesChanged = JSON.stringify(existingPatches) !== JSON.stringify(cleanRemoteList);
  const detailsChanged = changedIds.length > 0;

  if (!DRY_RUN) {
    if (patchesChanged) {
      fs.writeFileSync(patchesFile, JSON.stringify(cleanRemoteList, null, 2));
      console.log(`  💾 อัปเดต ${path.relative(ROOT, patchesFile)} (${cleanRemoteList.length} แพตช์)`);
    }
    if (detailsChanged) {
      // Keep keys sorted numerically descending for readability
      const sorted = Object.fromEntries(
        Object.entries(nextDetails).sort((a, b) => Number(b[0]) - Number(a[0]))
      );
      fs.writeFileSync(detailsFile, JSON.stringify(sorted, null, 2));
      console.log(`  💾 อัปเดต ${path.relative(ROOT, detailsFile)} (แพตช์ที่อัปเดต: ${changedIds.join(', ')})`);

      // Remove stale AI summaries for changed patches so outdated text (e.g. placeholder Patch #94) never shows
      const aiFile = path.join(ROOT, 'src/data/balancePatchAi.json');
      if (fs.existsSync(aiFile)) {
        const aiDoc = JSON.parse(fs.readFileSync(aiFile, 'utf8'));
        let removedAi = false;
        for (const cid of changedIds) {
          if (aiDoc.patches?.[cid]) {
            delete aiDoc.patches[cid];
            removedAi = true;
          }
        }
        if (removedAi) {
          fs.writeFileSync(aiFile, JSON.stringify(aiDoc, null, 1));
          console.log(`  🧹 ล้างสรุป AI เก่าของแพตช์ ${changedIds.join(', ')} เพื่อรอสร้างใหม่ให้ตรงข้อมูลล่าสุด`);
        }
      }
    }
  } else {
    console.log(`  [dry-run] patchesChanged=${patchesChanged}, detailsToUpdate=${changedIds.join(', ') || 'none'}`);
  }

  return { patchesUpdated: patchesChanged, detailsUpdated: detailsChanged, changedIds };
}

// ===========================================================================
// 2. SWARFARM MONSTERS, SKILLS & CLOUDFRONT PORTRAITS SYNC
// ===========================================================================
const ROLE_TH = {
  Attack: 'ตัวทำดาเมจ (Attack)',
  Defense: 'สายป้องกัน (Defense)',
  HP: 'สายเลือด (HP)',
  Support: 'ซัพพอร์ต (Support)',
};

const SUGGESTED_RUNES_TH = {
  Attack: 'Violent/Will หรือ Rage/Blade (ATK%/CRIT DMG/ATK%)',
  Defense: 'Violent/Will หรือ Guard/Destroy (SPD/DEF%/DEF%)',
  HP: 'Violent/Will หรือ Despair/Revenge (SPD/HP%/HP%)',
  Support: 'Swift/Will หรือ Violent/Will (SPD/HP%/HP%)',
};

const ELEM_TH_SHORT = {
  water: 'น้ำ',
  fire: 'ไฟ',
  wind: 'ลม',
  light: 'แสง',
  dark: 'มืด',
};

const EFFECT_THAI = {
  'Decrease DEF': { th: 'ลดเกราะ (Def Break)', type: 'debuff', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
  'Continuous DMG': { th: 'ความเสียหายต่อเนื่อง (Dot)', type: 'debuff', badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  Stun: { th: 'สตั๊น (Stun)', type: 'debuff', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  Freeze: { th: 'แช่แข็ง (Freeze)', type: 'debuff', badge: 'bg-sky-500/20 text-sky-300 border-sky-500/30' },
  Sleep: { th: 'หลับ (Sleep)', type: 'debuff', badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' },
  Provoke: { th: 'ยั่วยุ (Provoke)', type: 'debuff', badge: 'bg-orange-500/20 text-orange-300 border-orange-500/30' },
  Silence: { th: 'ใบ้ห้ามใช้สกิล (Silence)', type: 'debuff', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
  Oblivion: { th: 'ปิดพาสซีฟ (Oblivion)', type: 'debuff', badge: 'bg-red-500/20 text-red-300 border-red-500/30' },
  'Beneficial Effects Blocked': { th: 'ห้ามรับบัฟ (Block Buff)', type: 'debuff', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
  Unrecoverable: { th: 'ห้ามฮีล (Unrecoverable)', type: 'debuff', badge: 'bg-pink-500/20 text-pink-300 border-pink-500/30' },
  Brand: { th: 'ตราประทับ (Branding +25% DMG)', type: 'debuff', badge: 'bg-rose-600/20 text-rose-300 border-rose-600/30' },
  Bomb: { th: 'ติดตั้งระเบิด (Bomb)', type: 'debuff', badge: 'bg-orange-600/20 text-orange-300 border-orange-600/30' },
  'Decrease ATB': { th: 'ลดเกจเทิร์น (ATB Pushback)', type: 'debuff', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  'Absorb ATB': { th: 'ดูดเกจเทิร์น (Absorb ATB)', type: 'neutral', badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  'Increase ATB': { th: 'เพิ่มเกจเทิร์น (Boost ATB)', type: 'buff', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  'Decrease ATK': { th: 'ลดพลังโจมตี (ATK Break)', type: 'debuff', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
  'Decrease ATK SPD': { th: 'ลดความเร็วโจมตี (Slow)', type: 'debuff', badge: 'bg-slate-500/20 text-slate-300 border-slate-500/30' },
  'Increase ATK': { th: 'เพิ่มพลังโจมตี (บัฟดาบ)', type: 'buff', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  'Increase DEF': { th: 'เพิ่มพลังป้องกัน (บัฟโล่)', type: 'buff', badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  'Increase ATK SPD': { th: 'เพิ่มความเร็ว (บัฟสปีด)', type: 'buff', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  'Increase CRI Rate': { th: 'เพิ่มอัตราคริ (บัฟคริ)', type: 'buff', badge: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30' },
  Immunity: { th: 'ต้านทานสถานะ (บัฟอิมมูน)', type: 'buff', badge: 'bg-sky-400/20 text-sky-300 border-sky-400/30' },
  Invincible: { th: 'สถานะอมตะ (Invincible)', type: 'buff', badge: 'bg-yellow-400/20 text-yellow-300 border-yellow-400/30' },
  Endure: { th: 'สถานะอดทน (Endure)', type: 'buff', badge: 'bg-amber-400/20 text-amber-300 border-amber-400/30' },
  Shield: { th: 'เกราะบาเรีย (Shield)', type: 'buff', badge: 'bg-blue-400/20 text-blue-300 border-blue-400/30' },
  Cleanse: { th: 'ล้างดีบัฟ (Cleanse)', type: 'buff', badge: 'bg-teal-500/20 text-teal-300 border-teal-500/30' },
  Strip: { th: 'ลบล้างบัฟศัตรู (Strip)', type: 'neutral', badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  'Ignore DEF': { th: 'เจาะเกราะ (Ignore DEF)', type: 'neutral', badge: 'bg-red-500/20 text-red-300 border-red-500/30' },
  'Destroy HP': { th: 'ทำลาย HP สูงสุด (Destroy)', type: 'debuff', badge: 'bg-rose-700/20 text-rose-300 border-rose-700/30' },
  'Additional Turn': { th: 'ได้เทิร์นเพิ่ม (Extra Turn)', type: 'buff', badge: 'bg-emerald-400/20 text-emerald-300 border-emerald-400/30' },
  'Additional Attack': { th: 'โจมตีซ้ำ (Multi-Strike)', type: 'neutral', badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  Counter: { th: 'สวนกลับ (Counterattack)', type: 'buff', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  Threat: { th: 'คุกคาม (Threat State)', type: 'buff', badge: 'bg-rose-600/20 text-rose-300 border-rose-600/30' },
  Heal: { th: 'ฟื้นฟูพลังชีวิต (Heal)', type: 'buff', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  Revive: { th: 'ชุบชีวิตพันธมิตร (Revive)', type: 'buff', badge: 'bg-indigo-400/20 text-indigo-300 border-indigo-400/30' },
  'Soul Protection': { th: 'วิญญาณคุ้มครอง (เกิดใหม่เมื่อตาย)', type: 'buff', badge: 'bg-purple-400/20 text-purple-300 border-purple-400/30' },
};

// Map original monster family names to existing collab Thai skill records (by com2us prefix offset)
const ORIGINAL_TO_COLLAB_BASE = {
  362: 356, // Kiel -> Water Himmel
  363: 357, // Freuen -> Frieren
  364: 358, // Ruhe -> Fern
  365: 359, // Robust -> Stark
  366: 360, // Irren -> Ubel
};

const FAMILY_THAI_META = {
  Kiel: { familyTh: 'คีล (Himmel ออริจินัล)', thaiPrefix: 'คีล' },
  Freuen: { familyTh: 'ฟรอยเอน (Frieren ออริจินัล)', thaiPrefix: 'ฟรอยเอน' },
  Ruhe: { familyTh: 'รูเฮอ (Fern ออริจินัล)', thaiPrefix: 'รูเฮอ' },
  Robust: { familyTh: 'โรบัสต์ (Stark ออริจินัล)', thaiPrefix: 'โรบัสต์' },
  Irren: { familyTh: 'อิร์เรน (Ubel ออริจินัล)', thaiPrefix: 'อิร์เรน' },
};

function translateSkillDescription(desc) {
  if (!desc) return '';
  let th = desc;
  th = th.replace(/Attacks the enemy (\d+) times and deals damage proportionate to your Defense/gi, 'โจมตีศัตรู $1 ครั้ง โดยดาเมจตามพลังป้องกัน (DEF)');
  th = th.replace(/Attacks the enemy and deals damage proportionate to your Defense/gi, 'โจมตีศัตรู โดยดาเมจตามพลังป้องกัน (DEF)');
  th = th.replace(/Attacks the enemy (\d+) times and deals damage proportionate to your MAX HP/gi, 'โจมตีศัตรู $1 ครั้ง โดยดาเมจตาม HP สูงสุด (MAX HP)');
  th = th.replace(/Attacks the enemy and deals damage proportionate to your MAX HP/gi, 'โจมตีศัตรู โดยดาเมจตาม HP สูงสุด (MAX HP)');
  th = th.replace(/Attacks all enemies and deals damage proportionate to your Attack Speed/gi, 'โจมตีศัตรูทั้งหมด โดยดาเมจตามความเร็วโจมตี (SPD)');
  th = th.replace(/Attacks the enemy and deals damage proportionate to your Attack Speed/gi, 'โจมตีศัตรู โดยดาเมจตามความเร็วโจมตี (SPD)');
  th = th.replace(/Attacks all enemies (\d+) times/gi, 'โจมตีศัตรูทั้งหมด $1 ครั้ง');
  th = th.replace(/Attacks all enemies/gi, 'โจมตีศัตรูทั้งหมด');
  th = th.replace(/Attacks the enemy (\d+) times/gi, 'โจมตีศัตรู $1 ครั้ง');
  th = th.replace(/Attacks the enemy/gi, 'โจมตีศัตรูเป้าหมาย');
  th = th.replace(/proportionate to the enemy's MAX HP/gi, 'ตามค่า HP สูงสุดของศัตรู');
  th = th.replace(/proportionate to your Defense/gi, 'ตามพลังป้องกัน (DEF)');
  th = th.replace(/proportionate to your MAX HP/gi, 'ตาม HP สูงสุด (MAX HP)');
  th = th.replace(/proportionate to your Attack Speed/gi, 'ตามความเร็วโจมตี (SPD)');
  th = th.replace(/proportionate to your Attack Power/gi, 'ตามพลังโจมตี (ATK)');
  th = th.replace(/with a (\d+)% chance to stun the enemy for (\d+) turn[s]?/gi, 'มีโอกาส $1% สตั๊นศัตรู $2 เทิร์น');
  th = th.replace(/with a (\d+)% chance to stun for (\d+) turn[s]?/gi, 'มีโอกาส $1% สตั๊น $2 เทิร์น');
  th = th.replace(/to stun for (\d+) turn[s]? with a (\d+)% chance/gi, 'มีโอกาส $2% สตั๊น $1 เทิร์น');
  th = th.replace(/to decrease its Defense for (\d+) turn[s]? with a (\d+)% chance/gi, 'มีโอกาส $2% ลดเกราะ (Def Break) $1 เทิร์น');
  th = th.replace(/to remove (\d+) beneficial effect[s]? with a (\d+)% chance/gi, 'มีโอกาส $2% ลบล้างบัฟศัตรู $1 อย่าง');
  th = th.replace(/removes all beneficial effects/gi, 'ลบล้างบัฟทั้งหมด (Strip)');
  th = th.replace(/removes all harmful effects/gi, 'ลบล้างดีบัฟทั้งหมด (Cleanse)');
  th = th.replace(/increases your Attack Bar by (\d+)%/gi, 'เพิ่มเกจโจมตีตนเอง $1%');
  th = th.replace(/increases the Attack Bar of all allies by (\d+)%/gi, 'เพิ่มเกจโจมตีพันธมิตรทั้งหมด $1%');
  th = th.replace(/decreases the Attack Bar of all enemies by (\d+)%/gi, 'ลดเกจโจมตีศัตรูทั้งหมด $1%');
  th = th.replace(/grants Immunity for (\d+) turn[s]?/gi, 'มอบบัฟอิมมูน $1 เทิร์น');
  return th;
}

function generateTactics(s) {
  const parts = [];
  if (s.passive) parts.push('⚡ [สกิลติดตัว / Passive] ทำงานอัตโนมัติ');
  else if (s.slot === 1) parts.push('⚔️ [สกิล 1 / S1] ท่าโจมตีพื้นฐาน');
  else if (s.slot === 2) parts.push(`🎯 [สกิล 2 / S2] ${s.cooltime ? `คูลดาวน์ ${s.cooltime} เทิร์น` : 'สกิลสนับสนุน/โจมตี'}`);
  else parts.push(`💥 [สกิล ${s.slot || 3} / S${s.slot || 3}] ท่าไม้ตายหลัก${s.cooltime ? ` คูลดาวน์ ${s.cooltime} เทิร์น` : ''}`);
  if (s.aoe) parts.push('โจมตีหมู่ (AOE)');
  if ((s.hits || 1) > 1) parts.push(`${s.hits} ฮิต`);
  if (s.multiplier_formula) parts.push(`ตัวคูณ: ${s.multiplier_formula}`);
  return parts.join(' • ');
}

function translateLeaderSkill(ls) {
  if (!ls) return null;
  const attrMap = {
    HP: 'พลังชีวิต (HP)',
    'Attack Power': 'พลังโจมตี (ATK)',
    Defense: 'พลังป้องกัน (DEF)',
    'Attack Speed': 'ความเร็วโจมตี (SPD)',
    'Critical Rate': 'อัตราคริติคอล (CRI Rate)',
    Resistance: 'ความต้านทาน (RES)',
    Accuracy: 'ความแม่นยำ (ACC)',
    'Critical DMG': 'ความเสียหายคริติคอล (CRI DMG)',
  };
  const areaMap = {
    Guild: 'ในสงครามกิลด์ & กิลด์ซีจ (Guild Content)',
    Arena: 'ในอารีน่า (Arena)',
    Dungeon: 'ในดันเจี้ยน (Dungeon)',
    General: 'ในทุกคอนเทนต์การต่อสู้',
  };
  const elemMap = { Fire: 'ธาตุไฟ', Water: 'ธาตุน้ำ', Wind: 'ธาตุลม', Light: 'ธาตุแสง', Dark: 'ธาตุมืด' };
  const attr = attrMap[ls.attribute] || ls.attribute;
  const scope = ls.element ? `ที่มี${elemMap[ls.element] || ls.element}` : areaMap[ls.area] || '';
  const textTh = `เพิ่ม ${attr} ของมอนสเตอร์ฝ่ายเรา${scope ? ` ${scope}` : ''} ขึ้น ${ls.amount}%`;
  let iconName = `leader_skill_${String(ls.attribute || '').replace(/\s+/g, '_')}`;
  if (ls.element) iconName += `_${ls.element}`;
  else if (ls.area && ls.area !== 'General') iconName += `_${ls.area}`;
  return {
    attribute: ls.attribute,
    amount: ls.amount,
    area: ls.area,
    element: ls.element,
    textTh,
    textEn: `Increases the ${ls.attribute} of ally Monsters ${ls.element ? `with ${ls.element} attribute` : ls.area ? `in ${ls.area}` : ''} by ${ls.amount}%.`,
    iconUrl: `${CDN_LEADERS}${iconName}.png`,
  };
}

async function fetchAllSwarfarmMonsters() {
  const out = [];
  let url = 'https://swarfarm.com/api/v2/monsters/?obtainable=true&page_size=200';
  while (url) {
    const json = await fetchWithRetry(url, { as: 'json', timeoutMs: 25000 });
    out.push(...(json.results || []));
    url = json.next;
    if (url) await new Promise((r) => setTimeout(r, 250));
  }
  return out;
}

async function fetchSwarfarmSkillsByIds(ids) {
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  const skillMap = new Map();
  if (uniqueIds.length === 0) return skillMap;

  const CONCURRENCY = 10;
  let idx = 0;
  async function worker() {
    while (idx < uniqueIds.length) {
      const id = uniqueIds[idx++];
      try {
        const s = await fetchWithRetry(`https://swarfarm.com/api/v2/skills/${id}/`, { as: 'json', timeoutMs: 15000 });
        skillMap.set(id, s);
      } catch (err) {
        console.warn(`  ⚠️ ดึงสกิล #${id} ไม่สำเร็จ: ${err.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return skillMap;
}

function buildCanonicalEffectsMap(skillsDb) {
  const map = new Map();
  for (const [id, rec] of Object.entries(skillsDb)) {
    // Prefer older/canonical records (< 36200) so newly added monsters inherit established Thai effect labels/types
    const cid = Number(rec.cid || id.replace(/^m-/, ''));
    if (cid >= 36200) continue;
    for (const sk of rec.sk || []) {
      for (const e of sk.effects || []) {
        if (e.name && !map.has(e.name)) {
          map.set(e.name, {
            name: e.name,
            nameTh: e.nameTh || e.name,
            type: e.type || 'Neutral',
            badgeClass: e.badgeClass || 'bg-slate-500/20 text-slate-300 border-slate-500/30',
            iconUrl: e.iconUrl || '',
          });
        }
      }
    }
  }
  return map;
}

function buildSkillRecord(monsterObj, sfM, sfSkillMap, skillsDb, canonicalEffects) {
  const leader = translateLeaderSkill(sfM.leader_skill);
  // Look up collab counterpart if this is an original counterpart (362xx..366xx)
  const prefix = Math.floor(Number(sfM.com2us_id) / 100);
  const suffix = Number(sfM.com2us_id) % 100;
  const collabBase = ORIGINAL_TO_COLLAB_BASE[prefix];
  const collabRec = collabBase ? skillsDb[`m-${collabBase * 100 + suffix}`] : null;

  const sk = [];
  for (const sid of sfM.skills || []) {
    const s = sfSkillMap.get(sid);
    if (!s) continue;
    const slotLabel = s.passive ? 'Passive' : `S${s.slot || 1}`;
    const collabMatch = collabRec?.sk?.find((cs) => Number(cs.slot) === Number(s.slot));

    const effects = (s.effects || []).map((e) => {
      const eName = e.effect?.name || e.name || '';
      const canon = canonicalEffects?.get(eName);
      if (canon) {
        return {
          ...canon,
          ...(e.chance !== undefined && e.chance !== null ? { chance: e.chance } : {}),
        };
      }
      const rawType = e.effect?.is_buff === true ? 'Buff' : e.effect?.is_buff === false ? 'Debuff' : 'Neutral';
      const eIcon = e.effect?.icon_filename || e.icon_filename || '';
      const trans = EFFECT_THAI[eName] || { th: eName, type: rawType, badge: 'bg-slate-500/20 text-slate-300 border-slate-500/30' };
      const capType = trans.type ? trans.type.charAt(0).toUpperCase() + trans.type.slice(1) : rawType;
      return {
        name: eName,
        nameTh: trans.th,
        type: capType,
        ...(e.chance !== undefined && e.chance !== null ? { chance: e.chance } : {}),
        badgeClass: trans.badge,
        iconUrl: eIcon ? `https://swarfarm.com/static/herders/images/buffs/${eIcon}` : '',
      };
    });

    const skillups = (s.level_progress_description || []).map((u) =>
      String(u)
        .replace(/Damage \+(\d+)%/g, 'ความเสียหาย +$1%')
        .replace(/Effect Rate \+(\d+)%/g, 'โอกาสติดผล +$1%')
        .replace(/Recovery \+(\d+)%/g, 'การฟื้นฟู HP +$1%')
        .replace(/Shield \+(\d+)%/g, 'ปริมาณบาเรีย +$1%')
        .replace(/Cooltime Turn -(\d+)/g, 'ลดคูลดาวน์ -$1 เทิร์น')
    );

    sk.push({
      id: s.id,
      com2usId: s.com2us_id,
      name: s.name,
      slot: s.slot,
      slotLabel,
      isPassive: Boolean(s.passive),
      isAoe: Boolean(s.aoe),
      hits: s.hits || 1,
      cooldown: s.cooltime ?? null,
      cooldownText: s.passive ? 'สกิลติดตัว (Passive)' : s.cooltime ? `คูลดาวน์ ${s.cooltime} เทิร์น` : 'ไม่มีคูลดาวน์',
      multiplier: s.multiplier_formula || null,
      scalesWith: s.scales_with || [],
      description: s.description || '',
      descriptionTh: collabMatch?.descriptionTh || translateSkillDescription(s.description),
      tactics: collabMatch?.tactics || generateTactics(s),
      iconUrl: s.icon_filename ? `${CDN_SKILLS}${s.icon_filename}` : '',
      effects,
      skillups,
      maxLevel: s.max_level || 1,
    });
  }

  return {
    cid: String(sfM.com2us_id),
    name: monsterObj.name,
    bs: {
      hp: sfM.max_lvl_hp || 0,
      atk: sfM.max_lvl_attack || 0,
      def: sfM.max_lvl_defense || 0,
      spd: sfM.speed || 0,
      critRate: sfM.crit_rate || 15,
      critDmg: sfM.crit_damage || 50,
      res: sfM.resistance || 15,
      acc: sfM.accuracy || 0,
    },
    ls: leader,
    sk,
  };
}

async function downloadMissingMonsterImages(monsters, detailsObj) {
  const imgDir = path.join(ROOT, 'public/images/monsters');
  fs.mkdirSync(imgDir, { recursive: true });

  const targets = new Map(); // filename.png -> primaryUrl
  const registerUrl = (raw) => {
    if (!raw || typeof raw !== 'string') return;
    const m = raw.match(/(unit_icon_\d+_\d+_\d+)\.(png|jpg)/i);
    if (!m) return;
    const targetName = `${m[1]}.png`;
    if (!fs.existsSync(path.join(imgDir, targetName)) && !targets.has(targetName)) {
      const origFilename = `${m[1]}.${m[2]}`;
      targets.set(targetName, origFilename);
    }
  };

  for (const m of monsters) {
    registerUrl(m.avatarUrl);
    registerUrl(m.imageUrl);
  }
  for (const cards of Object.values(detailsObj || {})) {
    for (const c of cards || []) registerUrl(c.monsterImg);
  }

  const queue = [...targets.entries()];
  if (queue.length === 0) {
    console.log('  ✅ รูปภาพมอนสเตอร์ใน public/images/monsters/ ครบทุกรายการแล้ว');
    return 0;
  }

  console.log(`  🖼️ พบรูปตัวละครที่ยังไม่มีในเครื่อง ${queue.length} รูป — กำลังดาวน์โหลด...`);
  if (DRY_RUN) return queue.length;

  let ok = 0;
  let fail = 0;
  let idx = 0;
  const CONCURRENCY = 12;

  async function worker() {
    while (idx < queue.length) {
      const [localName, origFilename] = queue[idx++];
      const dest = path.join(imgDir, localName);
      const urls = [`${CDN_MONSTERS}${origFilename}`, `${SWARFARM_MONSTER_IMG}${origFilename}`];
      let downloaded = false;
      for (const u of urls) {
        try {
          const buf = await fetchWithRetry(u, { as: 'buffer', timeoutMs: 12000, retries: 1 });
          if (buf.length > 200) {
            fs.writeFileSync(dest, buf);
            ok++;
            downloaded = true;
            break;
          }
        } catch {
          // try fallback
        }
      }
      if (!downloaded) fail++;
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`  ✅ ดาวน์โหลดรูปสำเร็จ ${ok} รูป${fail ? ` (ไม่พบ ${fail} รูป — จะ fallback ไป CloudFront อัตโนมัติ)` : ''}`);
  return ok;
}

async function syncMonstersAndSkills(detailsObj) {
  console.log('\n[2/4] 🐉 ตรวจสอบมอนสเตอร์ใหม่ รูปภาพ และสกิลจาก SWARFARM...');
  const monstersFile = path.join(ROOT, 'src/data/allMonsters.json');
  const skillsFile = path.join(ROOT, 'src/data/monsterSkillsData.json');

  let monsters = JSON.parse(fs.readFileSync(monstersFile, 'utf8'));
  const skillsDb = JSON.parse(fs.readFileSync(skillsFile, 'utf8'));

  const remote = await fetchAllSwarfarmMonsters();
  const remoteById = new Map(remote.map((m) => [m.com2us_id, m]));
  console.log(`  📡 SWARFARM obtainable: ${remote.length} รายการ (local: ${monsters.length} ตัว)`);

  let monstersChanged = false;
  let skillsChanged = false;

  // Step 2a: Fix Cosmic Worm legacy guessed IDs (36111..36115 -> real 36711..36715)
  const COSMIC_MIGRATION = [
    ['36111', '36711', 'Maris'],
    ['36112', '36712', 'Volcaris'],
    ['36113', '36713', 'Auraris'],
    ['36114', '36714', 'Luminaris'],
    ['36115', '36715', 'Noctaris'],
  ];

  for (const [oldCid, newCid, name] of COSMIC_MIGRATION) {
    const sfM = remoteById.get(Number(newCid));
    if (!sfM) continue;
    const oldM = monsters.find((x) => x.id === `m-${oldCid}` || x.com2usId === oldCid);
    const hasNew = monsters.some((x) => x.id === `m-${newCid}` || x.com2usId === newCid);
    const realImg = `${CDN_MONSTERS}${sfM.image_filename}`;

    if (oldM && !hasNew) {
      monsters = monsters.filter((x) => x.id !== `m-${oldCid}` && x.com2usId !== oldCid);
      monsters.push({
        ...oldM,
        id: `m-${newCid}`,
        com2usId: newCid,
        name: sfM.name || name,
        avatarUrl: realImg,
        imageUrl: realImg,
        source: 'patch_9.3.6',
      });
      monstersChanged = true;
      console.log(`  🔧 แก้ไขรหัสและรูปจริง Cosmic Worm: ${name} (${oldCid} → ${newCid}, ${sfM.image_filename})`);
    } else if (oldM && hasNew) {
      monsters = monsters.filter((x) => x.id !== `m-${oldCid}` && x.com2usId !== oldCid);
      monstersChanged = true;
    }

    // Migrate Cosmic Worm Thai skills to real m-3671x key
    const oldSk = skillsDb[`m-${oldCid}`];
    if (oldSk && !skillsDb[`m-${newCid}`]) {
      skillsDb[`m-${newCid}`] = {
        ...oldSk,
        cid: newCid,
        bs: {
          hp: sfM.max_lvl_hp || oldSk.bs?.hp || 0,
          atk: sfM.max_lvl_attack || oldSk.bs?.atk || 0,
          def: sfM.max_lvl_defense || oldSk.bs?.def || 0,
          spd: sfM.speed || oldSk.bs?.spd || 0,
          critRate: sfM.crit_rate || 15,
          critDmg: sfM.crit_damage || 50,
          res: sfM.resistance || 15,
          acc: sfM.accuracy || 0,
        },
        ls: translateLeaderSkill(sfM.leader_skill) || oldSk.ls,
        sk: (oldSk.sk || []).map((s, idx) => ({
          ...s,
          id: sfM.skills?.[idx] || s.id,
        })),
      };
      delete skillsDb[`m-${oldCid}`];
      skillsChanged = true;
    } else if (oldSk && skillsDb[`m-${newCid}`]) {
      delete skillsDb[`m-${oldCid}`];
      skillsChanged = true;
    }
  }

  // Step 2b: Repair any broken/.svg avatarUrl in local catalog using SWARFARM
  for (const m of monsters) {
    const sfM = remoteById.get(Number(m.com2usId));
    if (!sfM || !sfM.image_filename) continue;
    if (!m.avatarUrl || m.avatarUrl.endsWith('.svg')) {
      const realImg = `${CDN_MONSTERS}${sfM.image_filename}`;
      m.avatarUrl = realImg;
      m.imageUrl = realImg;
      monstersChanged = true;
    }
  }

  // Step 2c: Find missing awakened obtainable monsters
  const haveIds = new Set(monsters.map((m) => Number(m.com2usId)));
  const missing = remote.filter(
    (m) => m.awaken_level >= 1 && m.archetype !== 'Material' && m.natural_stars >= 2 && !haveIds.has(m.com2us_id)
  );

  // Detect duplicate names within missing (like Freuen x5, Ruhe x5, Robust x5, Irren x5)
  const nameCounts = new Map();
  for (const m of missing) nameCounts.set(m.name, (nameCounts.get(m.name) || 0) + 1);
  const existingNames = new Set(monsters.map((m) => String(m.name || '').toLowerCase()));

  const newlyAdded = [];
  for (const m of missing) {
    const base = m.awakens_from ? remoteById.get(m.awakens_from) : null;
    const elemLower = (m.element || 'fire').toLowerCase();
    const elemTitle = elemLower.charAt(0).toUpperCase() + elemLower.slice(1);
    const needsElemPrefix = (nameCounts.get(m.name) || 0) > 1 || existingNames.has(m.name.toLowerCase());
    const displayName = needsElemPrefix ? `${elemTitle} ${m.name}` : m.name;

    const famMeta = FAMILY_THAI_META[m.name];
    const thaiName = famMeta ? `${famMeta.thaiPrefix} (${ELEM_TH_SHORT[elemLower] || elemLower})` : displayName;
    const thaiFamily = famMeta ? famMeta.familyTh : base?.name || m.name;
    const realImg = `${CDN_MONSTERS}${m.image_filename}`;
    const ls = translateLeaderSkill(m.leader_skill);

    const record = {
      id: `m-${m.com2us_id}`,
      com2usId: String(m.com2us_id),
      name: displayName,
      thaiName,
      unawakenedName: base?.name || m.name,
      family: base?.name || m.name,
      thaiFamily,
      element: elemLower,
      stars: m.natural_stars,
      archetype: m.archetype || '',
      leaderSkill: ls?.textTh || '',
      role: ROLE_TH[m.archetype] || '',
      suggestedRunes: SUGGESTED_RUNES_TH[m.archetype] || '',
      avatarUrl: realImg,
      imageUrl: realImg,
      ...(m.awaken_level === 2 ? { secondAwakened: true } : {}),
      source: Number(m.com2us_id) >= 36200 && Number(m.com2us_id) < 36700 ? 'patch_9.4.0' : 'swarfarm_auto',
    };
    monsters.push(record);
    newlyAdded.push({ record, sfM: m });
    monstersChanged = true;
  }

  if (newlyAdded.length > 0) {
    console.log(`  ✨ พบมอนสเตอร์ใหม่ ${newlyAdded.length} ตัว:`);
    for (const { record } of newlyAdded) {
      console.log(`     + ${record.com2usId} ${record.name} (${record.element}, ${record.stars}★)`);
    }
  } else {
    console.log('  ✅ รายชื่อมอนสเตอร์ครบตรงตาม SWARFARM แล้ว');
  }

  // Step 2d: Fetch skills for newly added monsters + normalize/fill any monster with com2usId >= 36200 missing or needing canonical effects
  const canonicalEffects = buildCanonicalEffectsMap(skillsDb);
  const skillNeeded = [];
  for (const m of monsters) {
    const cid = Number(m.com2usId);
    const sfM = remoteById.get(cid);
    const missingSkills = !skillsDb[m.id];
    const needsForceRebuild = FORCE && cid >= 36200 && cid < 36700;
    if (sfM && Array.isArray(sfM.skills) && sfM.skills.length > 0 && ((missingSkills && (cid >= 36200 || newlyAdded.some((x) => x.record.id === m.id))) || needsForceRebuild)) {
      skillNeeded.push({ record: m, sfM });
    }
  }

  if (skillNeeded.length > 0) {
    const allSkillIds = skillNeeded.flatMap((x) => x.sfM.skills || []);
    console.log(`  📖 กำลังดึงข้อมูลสกิลจาก SWARFARM สำหรับมอนสเตอร์ ${skillNeeded.length} ตัว (${allSkillIds.length} สกิล)...`);
    if (!DRY_RUN) {
      const sfSkillMap = await fetchSwarfarmSkillsByIds(allSkillIds);
      for (const { record, sfM } of skillNeeded) {
        skillsDb[record.id] = buildSkillRecord(record, sfM, sfSkillMap, skillsDb, canonicalEffects);
        skillsChanged = true;
      }
    }
  }

  // Sort monsters alphabetically
  monsters.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));

  if (!DRY_RUN) {
    if (monstersChanged) {
      fs.writeFileSync(monstersFile, JSON.stringify(monsters, null, 2));
      console.log(`  💾 อัปเดต ${path.relative(ROOT, monstersFile)} (รวม ${monsters.length} ตัว)`);
    }
    if (skillsChanged) {
      fs.writeFileSync(skillsFile, JSON.stringify(skillsDb));
      console.log(`  💾 อัปเดต ${path.relative(ROOT, skillsFile)} (รวม ${Object.keys(skillsDb).length} ตัว)`);
    }
  }

  // Step 2e: Download missing monster portrait PNGs
  let downloadedImages = 0;
  if (!SKIP_IMAGES) {
    downloadedImages = await downloadMissingMonsterImages(monsters, detailsObj);
  }

  // Step 2f: Rebuild skill shards & arena monster traits
  if (!DRY_RUN && (monstersChanged || skillsChanged)) {
    console.log('  📦 กำลังสร้าง Skill Shards และ Arena Traits ใหม่...');
    buildSkillShards({ root: ROOT, force: true });
    execFileSync(process.execPath, [path.join(ROOT, 'scripts/build_arena_teams.mjs')], { cwd: ROOT, stdio: 'inherit' });
  }

  return { monstersChanged, skillsChanged, addedCount: newlyAdded.length, downloadedImages };
}

// ===========================================================================
// 3. MAIN ORCHESTRATOR
// ===========================================================================
async function main() {
  loadEnvFile();
  console.log('==============================================================');
  console.log('🚀 SWM AUTO-DISCOVERY & UPDATE SYNCHRONIZER');
  console.log(`   โหมด: ${DRY_RUN ? 'DRY-RUN (ตรวจอย่างเดียว)' : 'LIVE SYNC (อัปเดตจริง)'}`);
  console.log('==============================================================');

  let patchResult = { patchesUpdated: false, detailsUpdated: false, changedIds: [] };
  if (!MONSTERS_ONLY) {
    patchResult = await syncBalancePatches();
  }

  const detailsFile = path.join(ROOT, 'src/data/balancePatchDetails.json');
  const detailsObj = fs.existsSync(detailsFile) ? JSON.parse(fs.readFileSync(detailsFile, 'utf8')) : {};

  let monsterResult = { monstersChanged: false, skillsChanged: false, addedCount: 0, downloadedImages: 0 };
  if (!PATCHES_ONLY) {
    monsterResult = await syncMonstersAndSkills(detailsObj);
  }

  // Step 3: AI Thai Patch Summaries (only for new/changed patches, cached by hash)
  if (!DRY_RUN && !SKIP_AI && !MONSTERS_ONLY && process.env.AI_API_KEY) {
    if (patchResult.changedIds.length > 0 || FORCE) {
      console.log('\n[3/4] 🤖 สร้างสรุปแพตช์ภาษาไทยด้วย AI...');
      for (const pid of patchResult.changedIds) {
        try {
          execFileSync(process.execPath, [path.join(ROOT, 'scripts/ai_patch_summaries.mjs'), `--patch=${pid}`], { cwd: ROOT, stdio: 'inherit' });
        } catch (err) {
          console.warn(`  ⚠️ AI summary patch #${pid} failed: ${err.message}`);
        }
      }
    } else {
      console.log('\n[3/4] 🤖 AI Patch Summaries: ไม่มีแพตช์ใหม่ที่ต้องสรุป');
    }
  } else {
    console.log('\n[3/4] 🤖 ข้าม AI Patch Summaries');
  }

  // Step 4: Publish to Supabase live_data (optional)
  if (!DRY_RUN && PUBLISH) {
    console.log('\n[4/4] ☁️ เผยแพร่ข้อมูลสดขึ้น Supabase live_data...');
    try {
      execFileSync(process.execPath, [path.join(ROOT, 'scripts/publish_live_data.mjs'), 'patches', 'patches-ai', 'patch-details'], { cwd: ROOT, stdio: 'inherit' });
    } catch (err) {
      console.warn(`  ⚠️ Publish live_data skipped/failed: ${err.message}`);
    }
  } else {
    console.log('\n[4/4] ☁️ จบการทำงาน (ใช้ --publish เพื่ออัปขึ้น Supabase live_data ทันที)');
  }

  console.log('\n==============================================================');
  console.log(`🎉 สรุปผล: แพตช์อัปเดต=${patchResult.changedIds.length}, มอนสเตอร์เพิ่ม=${monsterResult.addedCount}, โหลดรูปเพิ่ม=${monsterResult.downloadedImages}`);
  console.log('==============================================================');
}

main().catch((err) => {
  console.error('❌ Sync failed:', err);
  process.exit(1);
});
