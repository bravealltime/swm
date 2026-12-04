import React, { useState, useMemo, useEffect, useRef } from 'react';
import { BookOpen, Search, Swords, X, Filter, Info, Sparkles, RotateCcw, Trophy } from 'lucide-react';
import MonsterAvatar from '../components/MonsterAvatar';
import SkillTooltip from '../components/SkillTooltip';
import MonsterSkillsCard from '../components/MonsterSkillsCard';
import MonsterLivingData from '../components/MonsterLivingData';
import { MONSTERS } from '../data/monsters';
import { getSkillTags } from '../data/monsterSkills';
import { useMonsterSkills } from '../hooks/useMonsterSkills';
import { getMonsterLivingData } from '../utils/monsterLivingData';
import { monsterSlug } from '../router';

const isLatestOriginal = (m) => m.source === 'patch_9.4.0' || m.source === 'swarfarm_auto';
const isCosmicWorm = (m) => m.source === 'patch_9.3.6' || m.family === 'Cosmic Worm';
const mIsNew = (m) => isCosmicWorm(m) || isLatestOriginal(m);

/** Monster for a /monster/<slug> address (also accepts a plain name or catalog id). */
function monsterFromSlug(slug) {
  if (!slug) return null;
  const s = monsterSlug(slug);
  return MONSTERS.find((m) => monsterSlug(m.name) === s) || MONSTERS.find((m) => m.id === slug || String(m.com2usId) === slug) || null;
}

// same wording as the prerendered page (scripts/prerender_monsters.mjs): "ลูเชน (โจ๊กเกอร์ลม)" → "ลูเชน · โจ๊กเกอร์ลม"
const monsterTitle = (m) => {
  const thai = m.thaiName && m.thaiName !== m.name ? String(m.thaiName).replace(/\s*\((.*)\)\s*$/, ' · $1') : '';
  return `${m.name}${thai ? ` (${thai})` : ''} — สกิล สเตตัส และวิธีใช้ | SWM`;
};

const FALLBACK_SKILL_ICON = 'https://do9d4mpqk497d.cloudfront.net/common/images/skills36/skill_icon_0001_0_0.png';

// filter rows: a scrollable single line on phones (bleeding into the card padding), wrapping on wider screens
const chipStrip = 'flex items-center gap-1.5 overflow-x-auto chip-strip -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible';
const chip = 'shrink-0 whitespace-nowrap rounded-lg transition-all cursor-pointer';

// One grid tile. Skill icons fill in once the monster's shard has been fetched (see useMonsterSkills).
function MonsterCard({ monster, onSelect }) {
  const displayName = monster.thaiName || monster.nameTh || monster.name;
  const engName = monster.name || monster.nameEn || '';
  const family = monster.thaiFamily || monster.family || '';
  const role = monster.role || monster.roleTh || '';
  const skillsData = useMonsterSkills(monster);
  const isNew = mIsNew(monster);
  const arch = (monster.archetype || '').toLowerCase();

  // 3D Role tag styling
  const roleBadgeStyle = arch === 'attack'
    ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
    : arch === 'support'
    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
    : arch === 'defense'
    ? 'bg-blue-500/10 text-blue-300 border-blue-500/30'
    : arch === 'hp'
    ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
    : 'bg-purple-500/10 text-purple-300 border-purple-500/30';

  return (
    <div
      onClick={() => onSelect(monster)}
      className={`bg-gradient-to-b from-[#121c2d] via-[#0d1522] to-[#090e18] p-3 sm:p-3.5 rounded-2xl border transition-all duration-300 flex flex-col items-center text-center justify-between group cursor-pointer relative shadow-lg hover:shadow-2xl hover:-translate-y-1.5 hover:scale-[1.02] backdrop-blur-sm select-none ${
        isNew 
          ? 'border-amber-500/60 shadow-amber-500/20 ring-1 ring-amber-400/40' 
          : 'border-white/[0.08] hover:border-cyan-400/80 hover:shadow-cyan-500/15'
      }`}
    >
      {/* 3D Depth Card Glare/Sheen */}
      <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.05] to-transparent rounded-t-2xl pointer-events-none" />

      {/* NEW Badge if monster is from recent release */}
      {isNew && (
        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[9px] font-black bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 shadow-md shadow-amber-500/30 z-10 uppercase tracking-widest ring-1 ring-white/30 animate-pulse">
          NEW
        </span>
      )}

      {/* Monster Portrait & Name */}
      <div className="w-full flex flex-col items-center relative z-10">
        <div className="group-hover:scale-105 transition-transform duration-300 ease-out">
          <MonsterAvatar monster={monster} size="lg" />
        </div>
        <h3 className="font-extrabold text-xs sm:text-sm text-white group-hover:text-cyan-300 transition-colors mt-2.5 truncate max-w-full drop-shadow-sm">
          {displayName}
        </h3>
        <p className="text-[11px] text-slate-400 truncate max-w-full mt-0.5">
          {engName !== displayName ? engName : family}
        </p>
      </div>

      {/* Interactive Skill Hover Strip */}
      {skillsData && (
        <div
          className="w-full mt-2.5 pt-2 border-t border-white/[0.06] flex items-center justify-center gap-1.5 flex-wrap relative z-10"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Leader Skill Icon */}
          {skillsData.leaderSkill && (
            <SkillTooltip leaderSkill={skillsData.leaderSkill}>
              <div className="relative group/sk cursor-pointer">
                <img
                  src={skillsData.leaderSkill.iconUrl}
                  alt="Leader"
                  className="w-7 h-7 rounded-lg border border-amber-500/60 bg-black/60 p-0.5 group-hover/sk:border-amber-300 group-hover/sk:scale-110 shadow-sm transition-transform"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
                <span className="absolute -bottom-1 -right-1 text-[9px] font-black bg-amber-500 text-slate-950 px-1 rounded-sm leading-none shadow">
                  L
                </span>
              </div>
            </SkillTooltip>
          )}

          {/* Skills (S1, S2, S3/Passive) */}
          {(skillsData.skills || []).map((sk, sidx) => (
            <SkillTooltip key={sk.id || sidx} skill={sk}>
              <div className="relative group/sk cursor-pointer">
                <img
                  src={sk.iconUrl}
                  alt={sk.name}
                  className={`w-7 h-7 rounded-lg bg-black/60 p-0.5 border shadow-sm group-hover/sk:scale-110 transition-transform ${
                    sk.isPassive
                      ? 'border-purple-500/70 group-hover/sk:border-purple-400 shadow-purple-500/20'
                      : 'border-blue-500/60 group-hover/sk:border-cyan-400 shadow-blue-500/20'
                  }`}
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = FALLBACK_SKILL_ICON;
                  }}
                />
                <span className={`absolute -bottom-1 -right-1 text-[9px] font-bold px-0.5 rounded leading-none ${
                  sk.isPassive ? 'bg-purple-600 text-white' : 'bg-[#182333] text-slate-300 border border-slate-700'
                }`}>
                  {sk.slotLabel || `S${sidx + 1}`}
                </span>
              </div>
            </SkillTooltip>
          ))}
        </div>
      )}

      {/* Role label pill */}
      <div className="w-full mt-2 pt-1.5 border-t border-white/[0.04] relative z-10">
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border truncate block ${roleBadgeStyle}`}>
          {role || (monster.archetype ? `สาย ${monster.archetype}` : 'สายต่อสู้')}
        </span>
      </div>
    </div>
  );
}

// 3D Collectible Flip Card: Front shows high-res artwork & awakened stats, Back shows Guardian runes & 2/4/6 stats
function Monster3DFlipCard({ monster, livingData }) {
  const [isFlipped, setIsFlipped] = useState(false);

  const builds = livingData?.builds;
  const guardianStats = livingData?.guardianStats;
  const sets = builds?.sets || ['Violent', 'Will'];
  const slot2 = builds?.slot2 || 'SPD';
  const slot4 = builds?.slot4 || (monster.archetype === 'Attack' ? 'CD%' : 'HP%');
  const slot6 = builds?.slot6 || (monster.archetype === 'Attack' ? 'ATK%' : 'HP%');
  const subs = builds?.subs || ['SPD', 'HP%', 'DEF%', 'ACC%'];

  const elementColor = monster.element === 'fire' ? 'from-rose-500/20 via-[#181119] to-[#0a0e1a] border-rose-500/40 shadow-rose-500/10'
    : monster.element === 'water' ? 'from-sky-500/20 via-[#0e1626] to-[#090d18] border-sky-500/40 shadow-sky-500/10'
    : monster.element === 'wind' ? 'from-amber-500/20 via-[#161a15] to-[#090e18] border-amber-500/40 shadow-amber-500/10'
    : monster.element === 'light' ? 'from-yellow-400/20 via-[#1a1912] to-[#0a0d18] border-yellow-400/40 shadow-yellow-400/10'
    : 'from-purple-500/20 via-[#160f22] to-[#090d18] border-purple-500/40 shadow-purple-500/10';

  return (
    <div className="w-full select-none" style={{ perspective: '1200px' }}>
      <div
        onClick={() => setIsFlipped(!isFlipped)}
        className="relative w-full min-h-[250px] sm:min-h-[270px] rounded-2xl cursor-pointer group"
        style={{
          transformStyle: 'preserve-3d',
          transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          transition: 'transform 0.65s cubic-bezier(0.34, 1.56, 0.64, 1)'
        }}
      >
        {/* FRONT: High-res artwork & Awakened stats */}
        <div
          className={`absolute inset-0 rounded-2xl p-4 sm:p-5 bg-gradient-to-r ${elementColor} border shadow-2xl flex flex-col justify-between overflow-hidden`}
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
        >
          {/* 3D Depth card shine overlay */}
          <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.08] to-transparent pointer-events-none" />

          <div className="flex items-start justify-between gap-4 relative z-10">
            <div className="flex items-center gap-3.5">
              <div className="relative group-hover:scale-105 transition-transform duration-300">
                <MonsterAvatar monster={monster} size="xl" />
                <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-400 text-slate-950 shadow">
                  6★
                </span>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-amber-400 text-xs">{'★'.repeat(Math.min(6, monster.stars || 5))}</span>
                  <span className="text-[11px] font-bold text-slate-300 uppercase px-2 py-0.5 rounded-full bg-white/10">
                    {monster.element} • {monster.archetype || 'Combat'}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-black text-white mt-1 drop-shadow">
                  {monster.thaiName || monster.name}
                </h3>
                <p className="text-xs text-slate-400">
                  {monster.name} ({monster.thaiFamily || monster.family})
                </p>
              </div>
            </div>

            <div className="shrink-0 px-2.5 py-1 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-[11px] font-bold flex items-center gap-1 shadow-sm">
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">แตะเพื่อดูรูน Guardian</span>
              <span className="sm:hidden">ดูรูน</span>
            </div>
          </div>

          {/* Awakened Base Stats */}
          <div className="grid grid-cols-4 gap-2 mt-3 relative z-10">
            <div className="p-2 sm:p-2.5 rounded-xl bg-black/40 border border-white/5 text-center">
              <span className="text-[10px] text-slate-400 block font-semibold">❤️ HP พื้นฐาน</span>
              <span className="text-xs sm:text-sm font-black text-rose-300 font-mono">
                {Number(monster.base_hp || monster.hp || 10000).toLocaleString()}
              </span>
            </div>
            <div className="p-2 sm:p-2.5 rounded-xl bg-black/40 border border-white/5 text-center">
              <span className="text-[10px] text-slate-400 block font-semibold">⚔️ ATK</span>
              <span className="text-xs sm:text-sm font-black text-amber-300 font-mono">
                {Number(monster.base_attack || monster.attack || 700).toLocaleString()}
              </span>
            </div>
            <div className="p-2 sm:p-2.5 rounded-xl bg-black/40 border border-white/5 text-center">
              <span className="text-[10px] text-slate-400 block font-semibold">🛡️ DEF</span>
              <span className="text-xs sm:text-sm font-black text-sky-300 font-mono">
                {Number(monster.base_defense || monster.defense || 600).toLocaleString()}
              </span>
            </div>
            <div className="p-2 sm:p-2.5 rounded-xl bg-black/40 border border-white/5 text-center">
              <span className="text-[10px] text-slate-400 block font-semibold">⚡ SPD</span>
              <span className="text-xs sm:text-sm font-black text-cyan-300 font-mono">
                {monster.base_speed || monster.baseSpeed || 100}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-white/10 relative z-10">
            <span className="flex items-center gap-1.5 text-cyan-400 font-medium">
              <Sparkles className="w-3.5 h-3.5" /> 3D Collectible Hologram Card
            </span>
            <span className="text-slate-400 font-bold group-hover:text-white transition-colors">
              🔄 คลิกเพื่อพลิกการ์ด ➔
            </span>
          </div>
        </div>

        {/* BACK: Guardian Runes, 2/4/6 Main Stats & Priority Substats */}
        <div
          className="absolute inset-0 rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-purple-950/50 via-[#101424] to-[#080c16] border border-purple-500/40 shadow-2xl flex flex-col justify-between overflow-hidden"
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)'
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/40">
                <Trophy className="w-4 h-4 text-purple-300" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-black text-white">
                  รูนยอดนิยมระดับ Guardian (S39 Live Meta)
                </h4>
                <p className="text-[10px] text-slate-400">สถิติจริงจากผู้เล่นท็อป 1,000 ของโลก</p>
              </div>
            </div>

            <span className="px-2 py-0.5 rounded-lg bg-purple-500/20 text-purple-300 text-[10px] font-mono font-bold border border-purple-500/30">
              G3 Meta Build
            </span>
          </div>

          {/* Rune Sets & Slots 2/4/6 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-2 relative z-10">
            {/* Rune Sets */}
            <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
              <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">
                ⚡ เซ็ตรูนยอดนิยม (Recommended Sets)
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {sets.map((set, sidx) => (
                  <span
                    key={sidx}
                    className="px-2.5 py-1 rounded-lg text-xs font-black bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-sm"
                  >
                    {set}
                  </span>
                ))}
              </div>
            </div>

            {/* Slots 2 / 4 / 6 */}
            <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
              <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">
                🎯 ออปหลักช่อง 2 / 4 / 6
              </span>
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-cyan-300">
                <span className="px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-800/50">
                  ช่อง 2: {slot2}
                </span>
                <span className="px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-800/50">
                  ช่อง 4: {slot4}
                </span>
                <span className="px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-800/50">
                  ช่อง 6: {slot6}
                </span>
              </div>
            </div>
          </div>

          {/* Substats & Meta Stat */}
          <div className="flex items-center justify-between text-xs pt-2 border-t border-white/10 relative z-10">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400 font-semibold">ออปชั่นรองเน้น:</span>
              <span className="text-amber-300 font-mono font-bold text-[11px]">
                {subs.join(' > ')}
              </span>
            </div>

            {guardianStats?.winRate ? (
              <span className="text-emerald-400 font-mono font-extrabold text-xs">
                Winrate {guardianStats.winRate}
              </span>
            ) : (
              <span className="text-cyan-400 text-xs font-bold">
                🔄 คลิกเพื่อพลิกกลับ
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MonsterCatalogView({ initialSearch = '', initialMonster = '', onNavigate }) {
  const [initial] = useState(() => monsterFromSlug(initialMonster));
  const [searchQuery, setSearchQuery] = useState(initialSearch || initial?.name || '');
  const [selectedElement, setSelectedElement] = useState('all');
  const [selectedStars, setSelectedStars] = useState('all');
  const [selectedRole, setSelectedRole] = useState('all');
  const [selectedEffect, setSelectedEffect] = useState('all');
  const [showNewOnly, setShowNewOnly] = useState(false);
  const [showNewOriginalsOnly, setShowNewOriginalsOnly] = useState(false);
  const [selectedMonster, setSelectedMonster] = useState(initial);
  const [visibleCount, setVisibleCount] = useState(48);
  const inspectorOpenRef = useRef(false);

  // While the inspector is open the address bar shows /monster/<slug> — the same URL the
  // prerendered pages use — so it can be shared, bookmarked and indexed. Opening pushes a
  // history entry so the mobile Back button closes the overlay instead of leaving the site;
  // switching straight to another monster replaces, and closing returns to /catalog.
  useEffect(() => {
    if (selectedMonster) {
      const url = `/monster/${monsterSlug(selectedMonster.name)}`;
      if (window.location.pathname !== url) {
        if (inspectorOpenRef.current) window.history.replaceState(null, '', url);
        else window.history.pushState(null, '', url);
      }
      inspectorOpenRef.current = true;
      document.title = monsterTitle(selectedMonster);
      document.body.style.overflow = 'hidden'; // no background scroll behind the overlay (iOS)
      const onPop = () => setSelectedMonster(null);
      window.addEventListener('popstate', onPop);
      return () => {
        window.removeEventListener('popstate', onPop);
        document.body.style.overflow = '';
      };
    }
    inspectorOpenRef.current = false;
    if (window.location.pathname.startsWith('/monster/')) {
      window.history.replaceState(null, '', '/catalog');
      document.title = 'สารานุกรมมอนสเตอร์ | SWM';
    }
  }, [selectedMonster]);

  useEffect(() => {
    if (!selectedMonster) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setSelectedMonster(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedMonster]);

  const elements = [
    { id: 'all', name: 'ทุกธาตุ' },
    { id: 'fire', name: 'ไฟ (Fire)' },
    { id: 'water', name: 'น้ำ (Water)' },
    { id: 'wind', name: 'ลม (Wind)' },
    { id: 'light', name: 'แสง (Light)' },
    { id: 'dark', name: 'มืด (Dark)' },
  ];

  const stars = [
    { id: 'all', name: 'ทุกดาว' },
    { id: '5', name: '5 ดาว (Nat 5)' },
    { id: '4', name: '4 ดาว (Nat 4)' },
    { id: '3', name: '3 ดาว (Nat 3)' },
    { id: '2', name: '2 ดาว' },
    { id: '1', name: '1 ดาว' },
  ];

  const skillEffects = [
    { id: 'all', name: 'ทุกเอฟเฟกต์สกิล' },
    { id: 'Decrease DEF', name: '🛡️ ลดเกราะ (Def Break)' },
    { id: 'Stun', name: '💫 สตั๊น (Stun)' },
    { id: 'isPassive', name: '⚡ สกิลติดตัว (Passive)' },
    { id: 'isAoe', name: '💥 โจมตีหมู่ (AOE)' },
    { id: 'Immunity', name: '✨ บัฟอิมมูน (Immunity)' },
    { id: 'Strip', name: '🌪️ ลบล้างบัฟ (Strip)' },
    { id: 'Ignore DEF', name: '🗡️ เจาะเกราะ (Ignore DEF)' },
    { id: 'Brand', name: '🎯 ตราประทับ (Brand)' },
    { id: 'Provoke', name: '💢 ยั่วยุ (Provoke)' },
    { id: 'Continuous DMG', name: '🩸 ดอท (Continuous DMG)' },
  ];

  const teamRoles = [
    { id: 'all', name: 'ทุกบทบาททีม' },
    { id: 'Stripper', name: '🌪️ ปลดบัฟ (Stripper)' },
    { id: 'DefBreaker', name: '🛡️ เจาะ/ลดเกราะ (Def Break)' },
    { id: 'Booster', name: '⚡ เร่งเทิร์น/บัฟ (ATB Booster)' },
    { id: 'Nuker', name: '🗡️ ดาเมจหลัก (DPS / Nuker)' },
    { id: 'Healer', name: '💚 ซัพพอร์ต/ฮีล (Heal & Support)' },
    { id: 'Disrupter', name: '💫 ควบคุม/สตั๊น (CC & Disrupter)' },
  ];

  const newOriginalsCount = useMemo(() => MONSTERS.filter(isLatestOriginal).length, []);

  const filteredMonsters = useMemo(() => {
    return MONSTERS.filter(m => {
      if (showNewOnly && !isCosmicWorm(m)) return false;
      if (showNewOriginalsOnly && !isLatestOriginal(m)) return false;
      if (selectedElement !== 'all' && m.element !== selectedElement) return false;
      if (selectedStars !== 'all' && m.stars?.toString() !== selectedStars) return false;

      // Team Role Filter
      if (selectedRole !== 'all') {
        const tags = getSkillTags(m);
        const arch = (m.archetype || '').toLowerCase();
        const rStr = ((m.role || '') + ' ' + (m.roleTh || '')).toLowerCase();
        if (selectedRole === 'Stripper') {
          if (!tags?.effects?.includes('Strip') && !rStr.includes('strip') && !rStr.includes('ล้างบัฟ')) return false;
        } else if (selectedRole === 'DefBreaker') {
          if (!tags?.effects?.includes('Decrease DEF') && !tags?.effects?.includes('Ignore DEF') && !rStr.includes('เกราะ')) return false;
        } else if (selectedRole === 'Booster') {
          if (!tags?.effects?.includes('Increase ATB') && !tags?.effects?.includes('Increase ATK') && !tags?.effects?.includes('Increase SPD') && !rStr.includes('เร่ง') && !rStr.includes('boost')) return false;
        } else if (selectedRole === 'Nuker') {
          if (arch !== 'attack' && !tags?.effects?.includes('Ignore DEF') && !tags?.isAoe && !rStr.includes('ดาเมจ') && !rStr.includes('dps')) return false;
        } else if (selectedRole === 'Healer') {
          if (arch !== 'support' && !tags?.effects?.includes('Recovery') && !tags?.effects?.includes('Immunity') && !tags?.effects?.includes('Shield') && !rStr.includes('ซัพ') && !rStr.includes('ฮีล')) return false;
        } else if (selectedRole === 'Disrupter') {
          if (!tags?.effects?.includes('Stun') && !tags?.effects?.includes('Freeze') && !tags?.effects?.includes('Sleep') && !tags?.effects?.includes('Provoke') && !tags?.effects?.includes('Silence') && !rStr.includes('ป่วน') && !rStr.includes('สตั๊น')) return false;
        }
      }

      // Skill Effect Filter — answered from the bundled index, no shard needed
      if (selectedEffect !== 'all') {
        const tags = getSkillTags(m);
        if (!tags) return false;

        if (selectedEffect === 'isPassive') {
          if (!tags.isPassive) return false;
        } else if (selectedEffect === 'isAoe') {
          if (!tags.isAoe) return false;
        } else if (!tags.effects.includes(selectedEffect)) {
          return false;
        }
      }

      if (!searchQuery) return true;

      const q = searchQuery.toLowerCase().trim();
      const isNewQuery = ['ใหม่', 'มอนใหม่', 'ม่อนใหม่', 'new', 'มอนสเตอร์ใหม่', 'ตัวใหม่'].includes(q);
      if (isNewQuery) {
        return mIsNew(m);
      }

      const nameEn = (m.name || m.nameEn || '').toLowerCase();
      const nameTh = (m.thaiName || m.nameTh || '').toLowerCase();
      const fam = (m.family || '').toLowerCase();
      const famTh = (m.thaiFamily || '').toLowerCase();
      const arch = (m.archetype || '').toLowerCase();
      const role = (m.role || m.roleTh || '').toLowerCase();
      const source = (m.source || '').toLowerCase();

      return (
        nameEn.includes(q) ||
        nameTh.includes(q) ||
        fam.includes(q) ||
        famTh.includes(q) ||
        arch.includes(q) ||
        role.includes(q) ||
        source.includes(q)
      );
    });
  }, [searchQuery, selectedElement, selectedStars, selectedRole, selectedEffect, showNewOnly, showNewOriginalsOnly]);

  const displayedMonsters = useMemo(() => {
    return filteredMonsters.slice(0, visibleCount);
  }, [filteredMonsters, visibleCount]);

  const handleLoadMore = () => {
    setVisibleCount(prev => prev + 48);
  };

  const selectedMonsterSkills = useMonsterSkills(selectedMonster);

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* Header */}
      <div className="border-b border-[#1c2738] pb-5">
        <div className="flex items-center gap-2 text-xs font-mono text-purple-400 uppercase tracking-wider mb-1">
          <BookOpen className="w-4 h-4" />
          SWM Complete Monster Encyclopedia & Skills Breakdown • ({MONSTERS.length} ตัว)
        </div>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            สารานุกรมมอนสเตอร์ & ระบบตรวจสอบสกิล (Monster Skills Inspector)
          </h1>
          <button onClick={() => onNavigate?.('quiz')} className="shrink-0 self-start px-3.5 py-2 rounded-xl bg-fuchsia-600/90 hover:bg-fuchsia-500 text-white text-xs font-bold shadow-lg shadow-fuchsia-600/30 cursor-pointer">🎯 เล่นทายมอนจากสกิล</button>
        </div>
        {/* hidden on phones: with the filters below it pushed the first monster under the fold */}
        <p className="hidden sm:block text-sm text-slate-400 mt-1 max-w-3xl leading-relaxed">
          ฐานข้อมูลสกิลมอนสเตอร์ครบทุกตัว ทุกธาตุ ชี้เมาส์ (Hover) เพื่อดูคำอธิบายสกิล คูลดาวน์ ตัวคูณความเสียหาย ดีบัฟ และคลิกเพื่อเปิดหน้าต่างวิเคราะห์กลยุทธ์ฉบับเต็ม
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#101724] p-4 sm:p-5 rounded-2xl border border-[#1d2b3f] space-y-4 shadow-xl">
        {/* Search Box */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="w-full bg-[#0c121c] border border-[#1d2b3f] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            placeholder="ค้นหาชื่อมอนสเตอร์ (เช่น Savannah, ซาวันนาห์, Tractor, Juno, Dominic, Teshar, Feng Yan...)"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(48); }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white px-2 py-1"
            >
              ✕ ล้างค้นหา
            </button>
          )}
        </div>

        {/* Quick Filter: New Monsters Spotlight Chip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowNewOnly(!showNewOnly);
                setShowNewOriginalsOnly(false);
                setVisibleCount(48);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                showNewOnly
                  ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-slate-950 shadow-lg shadow-amber-500/25 ring-2 ring-amber-400'
                  : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>✨ มอนสเตอร์ใหม่ล่าสุด (Cosmic Worm)</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/40 font-mono text-amber-200">5 ตัว</span>
            </button>
            {newOriginalsCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowNewOriginalsOnly(!showNewOriginalsOnly);
                  setShowNewOnly(false);
                  setVisibleCount(48);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  showNewOriginalsOnly
                    ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950 shadow-lg shadow-cyan-500/25 ring-2 ring-cyan-400'
                    : 'bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>🆕 ตัวออริจินัลใหม่ (Kiel / Freuen / Ruhe / Robust / Irren)</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/40 font-mono text-cyan-200">{newOriginalsCount} ตัว</span>
              </button>
            )}
            {(showNewOnly || showNewOriginalsOnly) && (
              <button
                type="button"
                onClick={() => { setShowNewOnly(false); setShowNewOriginalsOnly(false); }}
                className="text-xs text-slate-400 hover:text-white px-2 py-1 underline cursor-pointer"
              >
                ✕ แสดงมอนสเตอร์ทั้งหมด ({MONSTERS.length})
              </button>
            )}
          </div>
          <span className="text-xs text-slate-400 font-mono hidden sm:inline">
            พบมอนสเตอร์ {filteredMonsters.length} ตัว
          </span>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-col gap-3 pt-1 border-t border-[#182333]">
          {/* Element & Star Buttons */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3">
            {/* Element Buttons */}
            <div className={chipStrip}>
              <span className="text-xs text-slate-400 font-bold mr-1 shrink-0">ธาตุ:</span>
              {elements.map((elem) => (
                <button
                  key={elem.id}
                  onClick={() => { setSelectedElement(elem.id); setVisibleCount(48); }}
                  className={`${chip} px-3 py-1.5 text-xs font-bold ${
                    selectedElement === elem.id
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'bg-[#0c121c] border border-[#1d2b3f] text-slate-300 hover:text-white hover:bg-[#152030]'
                  }`}
                >
                  {elem.name}
                </button>
              ))}
            </div>

            {/* Star Buttons */}
            <div className={chipStrip}>
              <span className="text-xs text-slate-400 font-bold mr-1 shrink-0">ดาว:</span>
              {stars.map((star) => (
                <button
                  key={star.id}
                  onClick={() => { setSelectedStars(star.id); setVisibleCount(48); }}
                  className={`${chip} px-3 py-1.5 text-xs font-bold ${
                    selectedStars === star.id
                      ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                      : 'bg-[#0c121c] border border-[#1d2b3f] text-slate-300 hover:text-white hover:bg-[#152030]'
                  }`}
                >
                  {star.name}
                </button>
              ))}
            </div>
          </div>

          {/* Team Roles Filter Strip */}
          <div className={`${chipStrip} pt-2 border-t border-[#182333]/60`}>
            <span className="text-xs text-cyan-400 font-bold mr-1 flex items-center gap-1 shrink-0">
              <Swords className="w-3.5 h-3.5 text-cyan-400" />
              บทบาททีม:
            </span>
            {teamRoles.map((r) => (
              <button
                key={r.id}
                onClick={() => { setSelectedRole(r.id); setVisibleCount(48); }}
                className={`${chip} px-2.5 py-1 text-xs font-semibold ${
                  selectedRole === r.id
                    ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30 font-bold'
                    : 'bg-[#0c121c] border border-[#1d2b3f] text-slate-300 hover:text-white hover:bg-[#152030]'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>

          {/* Skill Effects Filter */}
          <div className={`${chipStrip} pt-2 border-t border-[#182333]/60`}>
            <span className="text-xs text-slate-400 font-bold mr-1 flex items-center gap-1 shrink-0">
              <Filter className="w-3.5 h-3.5 text-blue-400" />
              กลไกสกิล:
            </span>
            {skillEffects.map((eff) => (
              <button
                key={eff.id}
                onClick={() => { setSelectedEffect(eff.id); setVisibleCount(48); }}
                className={`${chip} px-2.5 py-1 text-xs font-semibold ${
                  selectedEffect === eff.id
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30 font-bold'
                    : 'bg-[#0c121c] border border-[#1d2b3f] text-slate-300 hover:text-white hover:bg-[#152030]'
                }`}
              >
                {eff.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Counter Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs text-slate-400 px-1 gap-2">
        <span>
          แสดงผล <strong className="text-white font-mono">{displayedMonsters.length}</strong> ตัว จากที่ค้นพบ{' '}
          <strong className="text-purple-400 font-mono">{filteredMonsters.length}</strong> ตัว (รวมทั้งหมด {MONSTERS.length} ตัว)
        </span>
        <span className="hidden sm:flex text-blue-400 items-center gap-1 bg-blue-950/30 px-2.5 py-1 rounded-lg border border-blue-900/40">
          <Info className="w-3.5 h-3.5" />
          <span>เอาเมาส์ชี้ที่ไอคอนสกิลด้านล่างรูปเพื่อดูรายละเอียด หรือคลิกเพื่อดูหน้าต่างเจาะลึก 3D</span>
        </span>
      </div>

      {/* Monster Grid with 3D Collectible Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
        {displayedMonsters.map((monster) => (
          <MonsterCard key={monster.id} monster={monster} onSelect={setSelectedMonster} />
        ))}
      </div>

      {/* Zero-result guidance instead of a blank page */}
      {filteredMonsters.length === 0 && (
        <div className="py-16 text-center space-y-3">
          <div className="text-4xl">🔍</div>
          <div className="text-sm font-bold text-white">ไม่พบมอนสเตอร์ที่ตรงกับเงื่อนไข</div>
          <p className="text-xs text-slate-400">
            ลองตรวจสอบการสะกดชื่อ หรือคลายตัวกรองธาตุ/ดาว/บทบาท/เอฟเฟกต์แล้วค้นใหม่อีกครั้ง
          </p>
          <button
            onClick={() => { setSearchQuery(''); setSelectedElement('all'); setSelectedStars('all'); setSelectedRole('all'); setSelectedEffect('all'); }}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
          >
            ล้างการค้นหาและตัวกรองทั้งหมด
          </button>
        </div>
      )}

      {/* Load More Button */}
      {visibleCount < filteredMonsters.length && (
        <div className="pt-6 text-center">
          <button
            onClick={handleLoadMore}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-lg shadow-blue-600/20 cursor-pointer"
          >
            โหลดมอนสเตอร์เพิ่มเติม (+48 ตัว) • เหลืออีก {filteredMonsters.length - visibleCount} ตัว
          </button>
        </div>
      )}

      {/* Monster Detail Inspector Modal */}
      {selectedMonster && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedMonster(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-[#0c121c] border border-slate-700/80 rounded-2xl shadow-2xl relative overflow-hidden ring-1 ring-white/10">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#1d2b3f] bg-[#0c121c]/80 backdrop-blur-md shrink-0">
              <div className="flex items-center gap-3.5">
                <MonsterAvatar monster={selectedMonster} size="lg" />
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                      selectedMonster.element === 'fire' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                      selectedMonster.element === 'water' ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' :
                      selectedMonster.element === 'wind' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                      selectedMonster.element === 'light' ? 'bg-yellow-400/20 text-yellow-300 border border-yellow-400/30' :
                      'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                    }`}>
                      {selectedMonster.element}
                    </span>
                    <span className="text-amber-400 font-bold text-xs">
                      {'★'.repeat(Math.min(6, selectedMonster.stars || 5))}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      ({selectedMonster.archetype || 'Combat'})
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-xl font-black text-white mt-1">
                    {selectedMonster.thaiName || selectedMonster.nameTh || selectedMonster.name}
                  </h2>
                  <div className="text-xs text-slate-400">
                    {selectedMonster.name} ({selectedMonster.thaiFamily || selectedMonster.family})
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedMonster(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-white bg-[#101724] border border-[#1d2b3f] hover:border-slate-500 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
              {/* 3D Collectible Flip Card (Artwork & Awakened Stats vs Guardian Runes) */}
              <Monster3DFlipCard 
                monster={selectedMonster} 
                livingData={getMonsterLivingData(selectedMonster)} 
              />

              <MonsterSkillsCard 
                monsterData={selectedMonsterSkills || selectedMonster} 
                enableTooltip={false}
              />

              {/* Living Data Section (RTA Guardian, Duos, Counters, Balance Patches, 3MDC & Rune Builds) */}
              <div className="pt-3 border-t border-[#1d2b3f]">
                <MonsterLivingData 
                  monster={selectedMonster}
                  onNavigate={onNavigate}
                  onSelectMonster={(target) => {
                    const found = MONSTERS.find(
                      (m) => m.name === target || Number(m.com2usId) === Number(target) || m.id === target
                    );
                    if (found) setSelectedMonster(found);
                  }}
                />
              </div>
            </div>

            {/* Modal Actions Footer */}
            <div className="p-3.5 sm:p-4 border-t border-[#1d2b3f] bg-[#0c121c] flex items-center justify-between gap-3 shrink-0">
              <button
                onClick={() => {
                  const monName = selectedMonster.name;
                  setSelectedMonster(null);
                  if (onNavigate) {
                    onNavigate('3mdc', { search: monName });
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/30"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>ค้นหาสูตรแก้ทาง 3MDC สำหรับ {selectedMonster.name}</span>
              </button>

              <button
                onClick={() => setSelectedMonster(null)}
                className="px-4 py-2.5 rounded-xl bg-[#101724] hover:bg-[#182333] text-slate-300 hover:text-white font-bold text-xs border border-[#1d2b3f] cursor-pointer"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
