import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import BalancePatchesView from '../src/views/BalancePatchesView';
import MonsterCatalogView from '../src/views/MonsterCatalogView';
import allMonsters from '../src/data/allMonsters.json' with { type: 'json' };
import balancePatches from '../src/data/balancePatches.json' with { type: 'json' };
import balancePatchDetails from '../src/data/balancePatchDetails.json' with { type: 'json' };

const ROOT = path.resolve(__dirname, '..');

describe('Latest game patches, monsters, and portraits sync', () => {
  it('has Patch 94 (Nov 25, 2026) and Patch 93 (Sep 28, 2026) synced from SWGT', () => {
    expect(balancePatches.length).toBeGreaterThanOrEqual(94);
    expect(balancePatches[0].date).toContain('November 25, 2026');
    expect(balancePatchDetails['94']).toHaveLength(73);
    expect(balancePatchDetails['93']).toHaveLength(94);
  });

  it('uses real SWARFARM IDs and local PNG portraits for Cosmic Worm and new originals', () => {
    const cosmic = allMonsters.filter((m) => m.family === 'Cosmic Worm');
    expect(cosmic).toHaveLength(5);
    expect(cosmic.map((m) => m.com2usId).sort()).toEqual(['36711', '36712', '36713', '36714', '36715']);
    for (const m of cosmic) {
      expect(m.avatarUrl).toMatch(/unit_icon_0228_1_\d\.png$/);
      const localPng = path.join(ROOT, 'public/images/monsters', path.basename(m.avatarUrl));
      expect(fs.existsSync(localPng)).toBe(true);
    }

    const originals = allMonsters.filter((m) => m.source === 'patch_9.4.0');
    expect(originals.length).toBeGreaterThanOrEqual(21);
    for (const m of originals) {
      const localPng = path.join(ROOT, 'public/images/monsters', path.basename(m.avatarUrl));
      expect(fs.existsSync(localPng)).toBe(true);
    }
  });

  it('renders BalancePatchesView with latest Patch #94 and cross-patch search toggle', () => {
    const html = renderToString(React.createElement(BalancePatchesView, { onNavigate: vi.fn() })).replace(/<!-- -->/g, '');
    expect(html).toContain('Patch #94');
    expect(html).toContain('Shi Hou');
    expect(html).toContain('เฉพาะแพตช์นี้');
    expect(html).toContain(`${balancePatches.length} แพตช์`);
  });

  it('renders MonsterCatalogView with the new originals filter chip', () => {
    const html = renderToString(React.createElement(MonsterCatalogView, { onNavigate: vi.fn() })).replace(/<!-- -->/g, '');
    expect(html).toContain('ตัวออริจินัลใหม่');
    expect(html).toContain('21 ตัว');
  });
});
