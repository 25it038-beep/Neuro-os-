import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIso9660Image, estimateIsoSize, generateIsoArtifacts } from './iso9660';
import { DEFAULT_ISO_CONFIG, KERNEL_PROFILES, STORE_CATALOG } from '../data/catalog';

test('buildIso9660Image writes valid CD001 primary volume descriptor and terminator', () => {
  const iso = buildIso9660Image('NEURO_OS', [
    { isoName: 'README.TXT', displayName: 'README.TXT', content: 'Hello Neuro OS ISO' },
    { isoName: 'BUILD.SH', displayName: 'BUILD.SH', content: '#!/usr/bin/env bash\necho ok\n' },
  ]);

  const dec = new TextDecoder();
  // Sector 16: Primary Volume Descriptor
  assert.equal(iso[16 * 2048], 0x01);
  assert.equal(dec.decode(iso.slice(16 * 2048 + 1, 16 * 2048 + 6)), 'CD001');
  const volId = dec.decode(iso.slice(16 * 2048 + 40, 16 * 2048 + 48)).trim();
  assert.equal(volId, 'NEURO_OS');

  // Sector 17: Volume Descriptor Set Terminator
  assert.equal(iso[17 * 2048], 0xff);
  assert.equal(dec.decode(iso.slice(17 * 2048 + 1, 17 * 2048 + 6)), 'CD001');

  // Sector 21: First file payload
  const payload = dec.decode(iso.slice(21 * 2048, 21 * 2048 + 18));
  assert.equal(payload, 'Hello Neuro OS ISO');
});

test('generateIsoArtifacts embeds chosen Linux kernel and all selected apps', () => {
  const kernel = KERNEL_PROFILES[1]; // Linux 6.12 Zen
  const artifacts = generateIsoArtifacts(
    { ...DEFAULT_ISO_CONFIG, kernelId: kernel.id, isoName: 'neuro-custom' },
    kernel,
    STORE_CATALOG,
    '1.2.4'
  );

  assert.ok(artifacts.buildScript.includes('6.12.14-neuro-zen-amd64'));
  assert.ok(artifacts.packagesTxt.includes('com.valvesoftware.Steam'));
  assert.ok(artifacts.packagesTxt.includes('layer-windows'));
  assert.ok(artifacts.manifestJson.includes('neuro-custom.iso'));
  assert.ok(artifacts.manifestJson.includes('HS AI Solutions'));
  assert.ok(artifacts.rebrandScript.includes('Neuro OS by HS AI Solutions'));
  assert.ok(artifacts.rebrandScript.includes('USB_ONLY="1"'));
  assert.ok(artifacts.rebrandScript.includes('xorriso -as mkisofs'));
  assert.ok(artifacts.rebrandScript.includes('boot/grub/efi.img'));
  assert.ok(artifacts.rebrandScript.includes('-isohybrid-apm-hfsplus'));
  assert.ok(artifacts.rebrandScript.includes('.disk/info'));
  assert.ok(artifacts.rebrandScript.includes('boot/grub/splash.png'));
  assert.ok(artifacts.cargoToml.includes('name = "neuro-os-builder"'));
  assert.ok(artifacts.builderRs.includes('fn sha256_file'));
  assert.ok(artifacts.builderRs.includes('fn build_solid_png'));
  assert.ok(artifacts.builderRs.includes('source /boot/grub/config.cfg'));
  assert.ok(artifacts.builderRs.includes('-isohybrid-apm-hfsplus'));
  assert.ok(artifacts.neuroCliRs.includes('Neuro OS Rust System Doctor'));
  assert.ok(artifacts.workflowYml.includes('dtolnay/rust-toolchain@stable'));
  assert.ok(artifacts.workflowYml.includes('actions/checkout@v7'));
  assert.ok(artifacts.workflowYml.includes('softprops/action-gh-release@v3'));
  assert.ok(!artifacts.workflowYml.includes('actions/checkout@v4'));
  assert.ok(!artifacts.workflowYml.includes('softprops/action-gh-release@v2'));
  assert.ok(artifacts.workflowYml.includes('Free runner disk space'));
  assert.ok(artifacts.workflowYml.includes('cargo build --release --manifest-path neuro-rs/Cargo.toml'));
  assert.ok(artifacts.workflowYml.includes('neuro-iso-builder'));
  assert.ok(!artifacts.grubCfg.toLowerCase().includes('gleam'));
  assert.ok(!artifacts.packagesTxt.toLowerCase().includes('gleam'));
  assert.ok(!artifacts.manifestJson.toLowerCase().includes('gleam'));

  const estimate = estimateIsoSize(DEFAULT_ISO_CONFIG, kernel, STORE_CATALOG);
  assert.ok(estimate.estimatedIsoMb > 1000);
});
