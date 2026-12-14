import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_ADAPTERS,
  INITIAL_USAGE_HISTORY,
  computeTrafficShares,
  detectSameRouterTopology,
  distributeTraffic,
  formatSpeed,
  toggleExclusiveAccordion,
  usageLogsToCsv,
  validateConnectionRuleInput,
} from './bondingEngine';

test('detectSameRouterTopology identifies two Ethernet NICs connected to the same router gateway', () => {
  const topo = detectSameRouterTopology(INITIAL_ADAPTERS);
  assert.equal(topo.isSameRouter, true);
  assert.equal(topo.sharedGateway, '192.168.1.1');
  assert.equal(topo.bondedCount, 2);
  assert.equal(topo.totalLinkCapacityMbps, 2000);
});

test('distributeTraffic combines throughput across both same-router NICs above single-link 1Gbps limit', () => {
  const result = distributeTraffic(
    INITIAL_ADAPTERS,
    'same-router-multipath',
    1780,
    400,
    true,
    0
  );
  // Both 1Gbps NICs cap at 940 Mbps payload each => combined 1780 Mbps easily achieved
  assert.equal(result.combinedDownMbps, 1780);
  assert.equal(result.combinedUpMbps, 400);
  assert.equal(result.updatedAdapters[0].downloadMbps, 890);
  assert.equal(result.updatedAdapters[1].downloadMbps, 890);
});

test('distributeTraffic automatically fails over 100% of load when Ethernet 2 disconnects', () => {
  const withDrop = INITIAL_ADAPTERS.map((nic) =>
    nic.id === 'eth-2' ? { ...nic, status: 'disconnected' as const } : nic
  );
  const result = distributeTraffic(withDrop, 'same-router-multipath', 750, 200, true, 0);
  assert.equal(result.updatedAdapters[1].downloadMbps, 0);
  assert.equal(result.updatedAdapters[0].downloadMbps, 750);
  assert.equal(result.combinedDownMbps, 750);
});

test('distributeTraffic spills excess throughput to secondary NIC when higher-priority NIC saturates', () => {
  const prioritized = INITIAL_ADAPTERS.map((nic) =>
    nic.id === 'eth-1' ? { ...nic, priority: 1 as const, weight: 80 } : { ...nic, priority: 2 as const, weight: 20 }
  );
  const result = distributeTraffic(prioritized, 'same-router-multipath', 1500, 100, true, 0);
  // NIC 1 saturates at 940 Mbps, remaining 560 Mbps automatically spills to NIC 2
  assert.equal(result.updatedAdapters[0].downloadMbps, 940);
  assert.equal(result.updatedAdapters[1].downloadMbps, 560);
  assert.equal(result.combinedDownMbps, 1500);
});

test('active-passive-failover routes 100% to highest-priority connected adapter', () => {
  const prioritized = INITIAL_ADAPTERS.map((nic) =>
    nic.id === 'eth-1' ? { ...nic, priority: 2 as const } : { ...nic, priority: 1 as const }
  );
  const shares = computeTrafficShares(prioritized, 'active-passive-failover');
  assert.equal(shares['eth-2'], 1);
  assert.equal(shares['eth-1'], 0);
});

test('stopping the Windows service reverts Windows to single-NIC 940 Mbps ceiling', () => {
  const result = distributeTraffic(INITIAL_ADAPTERS, 'same-router-multipath', 1780, 400, false, 0);
  assert.equal(result.combinedDownMbps, 940);
  assert.equal(result.updatedAdapters[1].downloadMbps, 0);
});

test('formatSpeed converts cleanly between Mbps, Gbps, and MB/s', () => {
  assert.deepEqual(formatSpeed(850, 'Mbps'), { value: '850.0', unitLabel: 'Mbps' });
  assert.deepEqual(formatSpeed(1780, 'Mbps'), { value: '1.78', unitLabel: 'Gbps' });
  assert.deepEqual(formatSpeed(800, 'MB/s'), { value: '100.0', unitLabel: 'MB/s' });
});

test('toggleExclusiveAccordion starts closed, opens clicked item, closes previous item, and closes on re-click', () => {
  let open: string | null = null;
  open = toggleExclusiveAccordion(open, '1.00.00');
  assert.equal(open, '1.00.00');
  open = toggleExclusiveAccordion(open, '1.01.00');
  assert.equal(open, '1.01.00');
  open = toggleExclusiveAccordion(open, '1.01.00');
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
  assert.ok(lines[1].includes('Dec 07,daily,86.40,24.10'));
});
