// SPDX-License-Identifier: LGPL-2.1-or-later

import QUnit from 'qunit';

import {
    cpuPercent, formatBytes, formatGpu, formatGpuDetail, formatUptime, parseAmdgpu, parseDf, parseMeminfo, parseNvidiaSmi,
    parseProcStat, parseUptime,
} from '../../src/lib/system';

QUnit.module('system summary', () => {
    QUnit.test('cpu usage from two /proc/stat samples', assert => {
        const a = parseProcStat('cpu  100 0 100 700 100 0 0 0 0 0\ncpu0 1 2 3\n');
        const b = parseProcStat('cpu  150 0 150 750 100 0 0 0 0 0\n');
        assert.equal(cpuPercent(a, b), (100 / 150) * 100);
        assert.equal(cpuPercent(a, a), 0);
        assert.throws(() => parseProcStat('intr 1 2'), /no cpu line/);
    });

    QUnit.test('memory', assert => {
        const m = parseMeminfo('MemTotal:        4000 kB\nMemFree:  100 kB\nMemAvailable:    1000 kB\n');
        assert.deepEqual(m, { total: 4000 * 1024, used: 3000 * 1024 });
    });

    QUnit.test('disk', assert => {
        assert.deepEqual(parseDf('     1B-blocks        Used Mounted on\n 20000000000 5000000000 /\n'),
                         { size: 20000000000, used: 5000000000, mount: '/' });
    });

    QUnit.test('uptime and formatting', assert => {
        assert.equal(parseUptime('93784.55 180000.1\n'), 93784);
        assert.equal(formatUptime(93784), '1d 2h');
        assert.equal(formatUptime(3700), '1h 1m');
        assert.equal(formatUptime(59), '0m');
        assert.equal(formatBytes(512), '512 B');
        assert.equal(formatBytes(1536), '1.5 KiB');
        assert.equal(formatBytes(20 * 1024 ** 3), '20 GiB');
    });

    QUnit.test('nvidia-smi', assert => {
        const g = parseNvidiaSmi('0, Tesla P40, 37, 14941, 23040, 47\n1, NVIDIA GeForce, [N/A], 10, 8192, [N/A]\n\n');
        assert.equal(g.length, 2);
        assert.deepEqual(g[0], {
            id: 'nvidia0', name: 'Tesla P40', util: 37, memUsed: 14941 * 1024 ** 2, memTotal: 23040 * 1024 ** 2, temp: 47,
        });
        assert.equal(g[1].util, null);
        assert.equal(g[1].temp, null);
        assert.equal(formatGpu(g[0]), '37 %');
        assert.equal(formatGpuDetail(g[0]), '15 GiB / 23 GiB · 47 °C');
        assert.equal(formatGpu(g[1]), '');
        assert.equal(formatGpuDetail(g[1]), '10 MiB / 8.0 GiB');
        assert.deepEqual(parseNvidiaSmi(''), []);
    });

    QUnit.test('amdgpu sysfs', assert => {
        const g = parseAmdgpu('card1', '5\n', '16531456\n', '2147483648\n', '45000\n');
        assert.deepEqual(g, { id: 'amdgpu-card1', name: 'AMD Radeon', util: 5, memUsed: 16531456, memTotal: 2147483648, temp: 45 });
        assert.equal(formatGpu(g), '5 %');
        assert.equal(formatGpuDetail(g), '16 MiB / 2.0 GiB · 45 °C');
        const bare = parseAmdgpu('card2', null, null, null, null);
        assert.equal(formatGpu(bare), '');
        assert.equal(formatGpuDetail(bare), '');
    });
});
