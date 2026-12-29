import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBenchmarkMetrics,
  evaluateSpotlightMath,
  resolveCompatLaunch,
  runTerminalCommand,
} from './osEngine';
import { DEFAULT_SETTINGS } from '../data/catalog';

test('evaluateSpotlightMath solves arithmetic safely', () => {
  assert.equal(evaluateSpotlightMath('24 * 12'), 288);
  assert.equal(evaluateSpotlightMath('(100 + 50) / 3'), 50);
  assert.equal(evaluateSpotlightMath('2 ^ 8'), 256);
  assert.equal(evaluateSpotlightMath('10 / 0'), null);
  assert.equal(evaluateSpotlightMath('42'), null);
  assert.equal(evaluateSpotlightMath('window.alert(1)'), null);
});

test('computeBenchmarkMetrics adjusts for glass, lite mode, and game boost', () => {
  const glass = computeBenchmarkMetrics(
    { ...DEFAULT_SETTINGS, glassEnabled: true, liteMode: false, gameBoost: false },
    0,
    0
  );
  const boosted = computeBenchmarkMetrics(
    { ...DEFAULT_SETTINGS, glassEnabled: true, liteMode: true, gameBoost: true },
    0,
    0
  );

  assert.equal(glass.windowsBaselineMb, 4000);
  assert.equal(glass.compatIdleMb, 0);
  assert.ok(boosted.osUsedMb < glass.osUsedMb);
  assert.ok(boosted.savedPercent > 85);
});

test('resolveCompatLaunch routes installers to the right compatibility engine', () => {
  assert.match(resolveCompatLaunch('GameSetup.exe').engine, /Wine/);
  assert.match(resolveCompatLaunch('Notes.apk').engine, /Waydroid/);
  assert.match(resolveCompatLaunch('Tool.dmg').engine, /Darling/);
  assert.match(resolveCompatLaunch('Archive.zip').engine, /7zip/);
});

test('runTerminalCommand executes neuro subcommands accurately', () => {
  const metrics = computeBenchmarkMetrics(DEFAULT_SETTINGS, 1, 0);
  const boostRes = runTerminalCommand('neuro boost on', {
    settings: DEFAULT_SETTINGS,
    updater: {
      currentVersion: '1.2.4',
      availableVersion: '1.2.5',
      lastChecked: null,
      rollbackVersion: null,
      status: 'idle',
    },
    installedCount: 2,
    openWindowCount: 1,
    metrics,
  });

  assert.deepEqual(boostRes.action, { type: 'toggle-boost', value: true });

  const clearRes = runTerminalCommand('clear', {
    settings: DEFAULT_SETTINGS,
    updater: {
      currentVersion: '1.2.4',
      availableVersion: '1.2.5',
      lastChecked: null,
      rollbackVersion: null,
      status: 'idle',
    },
    installedCount: 2,
    openWindowCount: 1,
    metrics,
  });
  assert.equal(clearRes.clear, true);
});
