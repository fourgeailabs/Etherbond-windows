import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_VERSION,
  INITIAL_ADAPTERS,
  INITIAL_SETTINGS,
  INITIAL_USAGE_HISTORY,
  RELEASE_NOTES,
  computeTrafficShares,
  detectSameRouterTopology,
  distributeTraffic,
  formatSpeed,
  toggleExclusiveAccordion,
  usageLogsToCsv,
  validateConnectionRuleInput,
} from './bondingEngine';

test('v1.03.00 includes current release note and historical 1.02.00, 1.01.00, and 1.00.00 entries', () => {
  assert.equal(APP_VERSION, '1.03.00');
  assert.equal(RELEASE_NOTES.length, 4);
  assert.equal(RELEASE_NOTES[0].version, '1.03.00');
  assert.equal(RELEASE_NOTES[0].isCurrent, true);
  assert.equal(RELEASE_NOTES[1].version, '1.02.00');
  assert.equal(RELEASE_NOTES[1].isCurrent, false);
  assert.equal(RELEASE_NOTES[2].version, '1.01.00');
  assert.equal(RELEASE_NOTES[3].version, '1.00.00');
});

test('detectSameRouterTopology identifies all 4 network media and shared router gateway', () => {
  const topo = detectSameRouterTopology(INITIAL_ADAPTERS, INITIAL_SETTINGS.enabledMedia);
  assert.equal(topo.isSameRouter, true);
  assert.equal(topo.sharedGateway, '192.168.1.1');
  assert.equal(topo.sharedGatewayCount, 3); // Ethernet 1, Ethernet 2, Wi-Fi 6E
  assert.equal(topo.bondedCount, 5);
  assert.equal(topo.mediaCounts.ethernet, 2);
  assert.equal(topo.mediaCounts.wifi, 1);
  assert.equal(topo.mediaCounts.usb, 1);
  assert.equal(topo.mediaCounts.bluetooth, 1);
  assert.equal(topo.totalLinkCapacityMbps, 3704);
});

test('distributeTraffic combines Ethernet, Wi-Fi, USB, and Bluetooth simultaneously above 2.5 Gbps', () => {
  const result = distributeTraffic(
    INITIAL_ADAPTERS,
    'same-router-multipath',
    2780,
    600,
    true,
    0,
    INITIAL_SETTINGS.enabledMedia
  );
  // Effective max payload: 940 + 940 + 864 (Wi-Fi) + 408 (USB) + 16.8 (BT) = 3168.8 Mbps
  assert.equal(result.combinedDownMbps, 2780);
  assert.ok(result.updatedAdapters.every((nic) => nic.downloadMbps > 0));
  // Bluetooth ceiling is 24 * 0.70 = 16.8 Mbps
  const bt = result.updatedAdapters.find((a) => a.medium === 'bluetooth')!;
  assert.ok(bt.downloadMbps <= 16.8);
});

test('disabling Wi-Fi and Bluetooth media toggles excludes them immediately from traffic distribution', () => {
  const onlyWiredAndUsb = {
    ethernet: true,
    wifi: false,
    usb: true,
    bluetooth: false,
  };
  const result = distributeTraffic(
    INITIAL_ADAPTERS,
    'same-router-multipath',
    1800,
    300,
    true,
    0,
    onlyWiredAndUsb
  );
  const wifi = result.updatedAdapters.find((a) => a.medium === 'wifi')!;
  const bt = result.updatedAdapters.find((a) => a.medium === 'bluetooth')!;
  const usb = result.updatedAdapters.find((a) => a.medium === 'usb')!;
  assert.equal(wifi.downloadMbps, 0);
  assert.equal(bt.downloadMbps, 0);
  assert.ok(usb.downloadMbps > 0);
  assert.equal(result.combinedDownMbps, 1800);
});

test('distributeTraffic automatically fails over when Ethernet 2 disconnects across remaining media', () => {
  const withDrop = INITIAL_ADAPTERS.map((nic) =>
    nic.id === 'eth-2' ? { ...nic, status: 'disconnected' as const } : nic
  );
  const result = distributeTraffic(withDrop, 'same-router-multipath', 1400, 200, true, 0);
  assert.equal(result.updatedAdapters.find((a) => a.id === 'eth-2')!.downloadMbps, 0);
  assert.ok(Math.abs(result.combinedDownMbps - 1400) <= 0.2);
});

test('active-passive-failover routes 100% to highest-priority connected adapter', () => {
  const twoOnly = INITIAL_ADAPTERS.slice(0, 2).map((nic) =>
    nic.id === 'eth-1' ? { ...nic, priority: 2 as const } : { ...nic, priority: 1 as const }
  );
  const shares = computeTrafficShares(twoOnly, 'active-passive-failover');
  assert.equal(shares['eth-2'], 1);
  assert.equal(shares['eth-1'], 0);
});

test('stopping the Windows service reverts Windows to single-NIC 940 Mbps ceiling', () => {
  const result = distributeTraffic(INITIAL_ADAPTERS, 'same-router-multipath', 2780, 400, false, 0);
  assert.equal(result.combinedDownMbps, 940);
  assert.equal(result.updatedAdapters.filter((a) => a.downloadMbps > 0).length, 1);
});

test('formatSpeed converts cleanly between Mbps, Gbps, and MB/s', () => {
  assert.deepEqual(formatSpeed(850, 'Mbps'), { value: '850.0', unitLabel: 'Mbps' });
  assert.deepEqual(formatSpeed(2780, 'Mbps'), { value: '2.78', unitLabel: 'Gbps' });
  assert.deepEqual(formatSpeed(800, 'MB/s'), { value: '100.0', unitLabel: 'MB/s' });
});

test('toggleExclusiveAccordion starts closed, switches exclusively across 1.03.00 through 1.00.00, and closes on re-click', () => {
  let open: string | null = null;
  open = toggleExclusiveAccordion(open, '1.03.00');
  assert.equal(open, '1.03.00');
  open = toggleExclusiveAccordion(open, '1.02.00');
  assert.equal(open, '1.02.00');
  open = toggleExclusiveAccordion(open, '1.01.00');
  assert.equal(open, '1.01.00');
  open = toggleExclusiveAccordion(open, '1.00.00');
  assert.equal(open, '1.00.00');
  open = toggleExclusiveAccordion(open, '1.00.00');
  assert.equal(open, null);
});

test('validateConnectionRuleInput rejects blank fields and invalid ports, accepts valid rules', () => {
  assert.ok(validateConnectionRuleInput({ name: '', processName: 'steam.exe', portRange: '443' }));
  assert.ok(validateConnectionRuleInput({ name: 'Steam', processName: '', portRange: '443' }));
  assert.ok(validateConnectionRuleInput({ name: 'Steam', processName: 'steam.exe', portRange: 'abc' }));
  assert.equal(
    validateConnectionRuleInput({ name: 'Steam Downloads', processName: 'steam.exe', portRange: '27015-27030, 443' }),
    null
  );
});

test('usageLogsToCsv formats header and rows accurately', () => {
  const csv = usageLogsToCsv(INITIAL_USAGE_HISTORY.slice(0, 2));
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].startsWith('Period,Granularity,Download (GB)'));
  assert.ok(lines[1].includes('Dec 07,daily,112.40,31.20'));
});
