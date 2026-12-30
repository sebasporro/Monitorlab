/**
 * Liberty Monitor - Pure Vanilla JavaScript Client
 * Talks directly to Quarkus REST API (/api/server, /api/history, /api/categories, /api/config).
 */

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(unit === 0 ? 0 : 1)} ${UNITS[unit]}`;
}

function formatUptime(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  let s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (d || h) parts.push(`${h}h`);
  if (d || h || m) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(' ');
}

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)} s`;
  return formatUptime(ms);
}

function formatSignal(signal) {
  const v = signal.value;
  if (v === null || v === undefined) return '—';
  switch (signal.unit) {
    case 'bytes':
      return formatBytes(v);
    case '%':
      return `${v.toFixed(v < 10 ? 1 : 0)}%`;
    case 'ms':
      return signal.id === 'uptime.ms' ? formatUptime(v) : formatDuration(v);
    case 'epoch':
      return new Date(v).toLocaleString();
    case 'up=1':
      return v >= 1 ? 'Up' : 'Down';
    case 'count':
      return Math.round(v).toLocaleString();
    default:
      return Number.isInteger(v) ? String(v) : v.toFixed(2);
  }
}

const STATUS_LABELS = {
  OK: 'Healthy',
  WARN: 'Warning',
  CRIT: 'Critical',
  UNKNOWN: 'Not measured'
};

const SIGNAL_METADATA = {
  'jmx.responseMs': {
    source: 'JMX REST Endpoint (/IBMJMXConnectorREST)',
    description: 'Round-trip HTTP time required to contact Liberty REST Connector and query runtime MBeans.',
    thresholds: 'Warn > 500 ms, Crit > 2000 ms'
  },
  'health.started': {
    source: 'MicroProfile Health (/health/started)',
    description: 'MicroProfile startup probe: indicates whether the server and all deployed startup checks have passed.',
    thresholds: 'Must be Up (1.0)'
  },
  'health.live': {
    source: 'MicroProfile Health (/health/live)',
    description: 'MicroProfile liveness probe: indicates if the server runtime is functioning or should be restarted by container orchestrator.',
    thresholds: 'Must be Up (1.0)'
  },
  'health.ready': {
    source: 'MicroProfile Health (/health/ready)',
    description: 'MicroProfile readiness probe: indicates whether Liberty is accepting network traffic and ready to process requests.',
    thresholds: 'Must be Up (1.0)'
  },
  'probe.responseMs': {
    source: 'App HTTP Probe (LIBERTY_APP_PROBE_URL or /health/ready)',
    description: 'HTTP response latency of the monitored target application or readiness endpoint.',
    thresholds: 'Warn > 500 ms, Crit > 2000 ms'
  },
  'probe.firstResponseMs': {
    source: 'App Probe (Cold-start capture)',
    description: 'Latency of the very first successful HTTP response seen after Liberty started or restarted.',
    thresholds: 'Informational'
  },
  'uptime.ms': {
    source: 'java.lang:type=Runtime -> Uptime',
    description: 'Total uptime of the Java Virtual Machine running the Liberty instance.',
    thresholds: 'Informational'
  },
  'startTime': {
    source: 'java.lang:type=Runtime -> StartTime',
    description: 'Epoch timestamp when the JVM process was launched.',
    thresholds: 'Informational'
  },
  'startup.durationMs': {
    source: 'messages.log (Event CWWKF0011I)',
    description: 'Exact time Liberty required to initialize kernel, load features, and start applications.',
    thresholds: 'Informational'
  },
  'heap.usedBytes': {
    source: 'java.lang:type=Memory -> HeapMemoryUsage.used',
    description: 'Current allocated Java heap memory consumed by live objects and runtime buffers.',
    thresholds: 'Evaluated via heap.usedPercent'
  },
  'heap.maxBytes': {
    source: 'java.lang:type=Memory -> HeapMemoryUsage.max',
    description: 'Maximum configured heap ceiling (-Xmx) available to the JVM.',
    thresholds: 'Informational'
  },
  'heap.usedPercent': {
    source: 'java.lang:type=Memory -> used / max * 100',
    description: 'Percentage of maximum Java heap memory currently in use.',
    thresholds: 'Warn > 80%, Crit > 90%'
  },
  'nonheap.usedBytes': {
    source: 'java.lang:type=Memory -> NonHeapMemoryUsage.used',
    description: 'Memory allocated for Metaspace, class metadata, JIT compiled code cache, and JVM internal structures.',
    thresholds: 'Informational'
  },
  'os.memUsedPercent': {
    source: 'java.lang:type=OperatingSystem -> Total & Free Memory',
    description: 'Percentage of physical RAM consumed across the whole host system.',
    thresholds: 'Informational'
  },
  'gc.percent': {
    source: 'java.lang:type=GarbageCollector,* -> CollectionTime delta',
    description: 'Share of wall-clock time spent inside garbage collection pauses during the latest sample interval.',
    thresholds: 'Warn > 10%, Crit > 25%'
  },
  'gc.count': {
    source: 'java.lang:type=GarbageCollector,* -> CollectionCount',
    description: 'Cumulative number of garbage collections performed since JVM startup.',
    thresholds: 'Informational'
  },
  'cpu.processPercent': {
    source: 'java.lang:type=OperatingSystem -> ProcessCpuLoad',
    description: 'CPU utilisation percentage consumed specifically by the Liberty JVM process.',
    thresholds: 'Warn > 80%, Crit > 95%'
  },
  'cpu.systemPercent': {
    source: 'java.lang:type=OperatingSystem -> CpuLoad',
    description: 'Total host CPU utilisation across all system processes and kernel activity.',
    thresholds: 'Informational'
  },
  'cpu.load1m': {
    source: 'java.lang:type=OperatingSystem -> SystemLoadAverage',
    description: 'System load average over the last 1 minute (number of runnable processes queuing for CPU).',
    thresholds: 'Informational'
  },
  'fd.percent': {
    source: 'java.lang:type=OperatingSystem -> Open & Max File Descriptors',
    description: 'Percentage of allowed file descriptors currently held open by Liberty.',
    thresholds: 'Warn > 70%, Crit > 90%'
  },
  'threads.count': {
    source: 'java.lang:type=Threading -> ThreadCount',
    description: 'Current live JVM thread count including daemon, executor, and background threads.',
    thresholds: 'Informational'
  },
  'executor.active': {
    source: 'WebSphere:type=ThreadPoolStats,name=Default Executor -> ActiveThreads',
    description: 'Number of worker threads in Liberty Default Executor currently executing tasks.',
    thresholds: 'Informational'
  },
  'executor.percent': {
    source: 'WebSphere:type=ThreadPoolStats -> Active / PoolSize * 100',
    description: 'Utilisation of the WebSphere Liberty thread pool.',
    thresholds: 'Warn > 80%, Crit > 95%'
  },
  'http.requests': {
    source: 'WebSphere:type=HttpServerStats,* -> Count',
    description: 'Total HTTP requests processed by Liberty HTTP endpoint channels.',
    thresholds: 'Informational'
  },
  'http.errorPercent': {
    source: 'WebSphere:type=HttpServerStats,* -> 5xx ResponseStatus ratio',
    description: 'Percentage of HTTP requests that resulted in 5xx server errors during the last interval.',
    thresholds: 'Warn > 1%, Crit > 5%'
  },
  'http.avgMs': {
    source: 'WebSphere:type=HttpServerStats,* -> Duration / Count delta',
    description: 'Average HTTP request processing time across all routes.',
    thresholds: 'Warn > 500 ms, Crit > 2000 ms'
  },
  'requests.active': {
    source: 'WebSphere:type=RequestTimingStats,* -> ActiveRequestCount',
    description: 'Number of servlet and application requests currently executing.',
    thresholds: 'Informational'
  },
  'requests.slow': {
    source: 'WebSphere:type=RequestTimingStats,* -> SlowRequestCount',
    description: 'Currently running requests that have exceeded the slow request threshold.',
    thresholds: 'Warn > 0'
  },
  'requests.hung': {
    source: 'WebSphere:type=RequestTimingStats,* -> HungRequestCount',
    description: 'Currently running requests that are hung or unresponsive.',
    thresholds: 'Crit > 0'
  },
  'sessions.active': {
    source: 'WebSphere:type=SessionStats,* -> ActiveCount',
    description: 'HTTP Sessions currently in use by active client connections.',
    thresholds: 'Informational'
  },
  'sessions.live': {
    source: 'WebSphere:type=SessionStats,* -> LiveCount',
    description: 'Total cached HTTP sessions held in memory.',
    thresholds: 'Informational'
  }
};

function statusIconSvg(status, size = 16) {
  switch (status) {
    case 'OK':
      return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="currentColor">
        <path d="M8 1a7 7 0 1 0 7 7A7 7 0 0 0 8 1zm3.7 5.7l-4.2 4.2a.7.7 0 0 1-1 0l-2.2-2.2a.7.7 0 0 1 1-1l1.7 1.7 3.7-3.7a.7.7 0 1 1 1 1z"/>
      </svg>`;
    case 'WARN':
      return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="currentColor">
        <path d="M8 1L1 14h14L8 1zm0 3.2L12.7 12H3.3L8 4.2zm-.8 3.8v2h1.6V8H7.2zm0 2.8v1.6h1.6v-1.6H7.2z"/>
      </svg>`;
    case 'CRIT':
      return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="currentColor">
        <path d="M8 1a7 7 0 1 0 7 7A7 7 0 0 0 8 1zm3 8.6L9.6 8l1.4-1.6-1.4-1.4L8 6.4 6.4 5 5 6.4 6.4 8 5 9.6 6.4 11 8 9.6l1.6 1.4z"/>
      </svg>`;
    default:
      return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="currentColor">
        <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="2"/>
        <line x1="3" y1="13" x2="13" y2="3" stroke="currentColor" stroke-width="2"/>
      </svg>`;
  }
}

function renderStatusBadge(status, size = 16) {
  const label = STATUS_LABELS[status] || status;
  return `
    <span class="status-indicator status-${status}">
      ${statusIconSvg(status, size)}
      <span>${label}</span>
    </span>
  `;
}

const CATEGORY_META = {
  AVAILABILITY: {
    label: 'Availability & Health',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M16 2a14 14 0 1 0 14 14A14 14 0 0 0 16 2zm0 26a12 12 0 1 1 12-12 12 12 0 0 1-12 12z"/><path d="M15 8h2v9h-2zm0 11h2v2h-2z"/><path d="M22.5 13.5l-4-4-1.4 1.4 2.6 2.6H10v2h9.7l-2.6 2.6 1.4 1.4 4-4z"/></svg>`,
    description: 'MicroProfile /health readiness/liveness probes, JMX REST bridge reachability, and response ping latencies.',
    chartIds: ['latency']
  },
  MEMORY: {
    label: 'JVM Memory & GC',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M26 4H6a2 2 0 0 0-2 2v20a2 2 0 0 0 2 2h20a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 22H6V6h20v20z"/><path d="M10 10h12v12H10z"/></svg>`,
    description: 'JVM heap utilisation, maximum capacity, non-heap metaspace, OS memory, and GC pause times.',
    chartIds: ['memory']
  },
  CPU: {
    label: 'CPU & Host System',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M28 14V8a2 2 0 0 0-2-2h-6V2h-2v4h-4V2h-2v4H6a2 2 0 0 0-2 2v6H0v2h4v4H0v2h4v6a2 2 0 0 0 2 2h6v4h2v-4h4v4h2v-4h6a2 2 0 0 0 2-2v-6h4v-2h-4v-4h4v-2h-4zM6 26V8h20v18H6z"/></svg>`,
    description: 'Liberty JVM process CPU percentage, host system CPU, 1-minute load average, and open file descriptors.',
    chartIds: ['cpu']
  },
  DISK: {
    label: 'Storage & Disk Drives',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M26 4H6a2 2 0 0 0-2 2v20a2 2 0 0 0 2 2h20a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm-6 20H8v-2h12v2zm6-6H6V6h20v12z"/></svg>`,
    description: 'Local filesystem mount utilisation, free disk space, and storage thresholds for Liberty directories.',
    chartIds: []
  },
  THREADS: {
    label: 'Threads & Concurrency',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M22 4h-4V2h-4v2h-4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h4v4h-4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-4v-4h4a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM10 6h12v6H10zm12 20H10v-6h12z"/></svg>`,
    description: 'JVM thread count, peak threads, Liberty ThreadPoolStats active worker threads, and executor utilisation.',
    chartIds: ['threads']
  },
  REQUESTS: {
    label: 'HTTP Traffic & Errors',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M16 2a14 14 0 1 0 14 14A14 14 0 0 0 16 2zm0 2a11.94 11.94 0 0 1 7.7 2.84L6.84 23.7A11.94 11.94 0 0 1 4 16 12 12 0 0 1 16 4zm0 24a11.94 11.94 0 0 1-7.7-2.84L25.16 8.3A11.94 11.94 0 0 1 28 16a12 12 0 0 1-12 12z"/></svg>`,
    description: 'HttpServerStats total requests, average response latency, HTTP 5xx error percentage, and slow requests.',
    chartIds: ['latency']
  },
  POOLS: {
    label: 'JDBC Connection Pools',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M16 2C8.82 2 3 4.69 3 8v16c0 3.31 5.82 6 13 6s13-2.69 13-6V8c0-3.31-5.82-6-13-6zm0 2c6.07 0 11 2.24 11 4s-4.93 4-11 4-11-2.24-11-4 4.93-4 11-4zm11 12c0 1.76-4.93 4-11 4s-11-2.24-11-4v-2.36C6.88 15.06 11.13 16 16 16s9.12-.94 11-2.36zm0 8c0 1.76-4.93 4-11 4s-11-2.24-11-4v-2.36C6.88 23.06 11.13 24 16 24s9.12-.94 11-2.36z"/></svg>`,
    description: 'DataSource connection pool utilisation, in-use handles, and average connection acquisition wait time.',
    chartIds: []
  },
  SESSIONS: {
    label: 'Web Application Sessions',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M16 4a5 5 0 1 1-5 5 5 5 0 0 1 5-5m0-2a7 7 0 1 0 7 7 7 7 0 0 0-7-7zM26 30h-2v-5a5 5 0 0 0-5-5H13a5 5 0 0 0-5 5v5H6v-5a7 7 0 0 1 7-7h6a7 7 0 0 1 7 7z"/></svg>`,
    description: 'Active HTTP sessions currently processing requests and live sessions cached in memory.',
    chartIds: []
  },
  STARTUP: {
    label: 'Startup & Server Lifecycle',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M16 2a14 14 0 1 0 14 14A14 14 0 0 0 16 2zm0 26a12 12 0 1 1 12-12 12 12 0 0 1-12 12z"/><path d="M15 8h2v8l5.25 3.15-.75 1.7-6.5-3.85z"/></svg>`,
    description: 'Server uptime duration, JVM start epoch, initialisation duration from messages.log (CWWKF0011I).',
    chartIds: []
  },
  LOGS: {
    label: 'Server Logs & Configuration',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M26 2H6a2 2 0 0 0-2 2v24a2 2 0 0 0 2 2h20a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm0 26H6V4h20z"/><path d="M10 9h12v2H10zm0 5h12v2H10zm0 5h8v2h-8z"/></svg>`,
    description: 'Live tail of messages.log next to the server.xml in effect. Read-only; passwords and secrets in server.xml are masked.',
    chartIds: []
  },
  APPS: {
    label: 'Deployed Applications',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M28 4H4a2 2 0 0 0-2 2v20a2 2 0 0 0 2 2h24a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 2v4H4V6zM4 26V12h6v14zm8 0V12h16v14z"/></svg>`,
    description: 'Applications deployed on this Liberty server: lifecycle state (ApplicationMBean) and servlet request counts and average response time (ServletStats, needs monitor-1.0).',
    chartIds: []
  },
  TRENDS: {
    label: 'Trends & Performance Analytics',
    icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M4 4h2v22h22v2H4z"/><path d="M10 20l6-6 4 4 8-10 1.41 1.41-9.41 11.75-4-4-4.59 4.59z"/></svg>`,
    description: 'Historical time-series telemetry charts tracking CPU, memory heap, threads, and response times.',
    chartIds: ['memory', 'cpu', 'threads', 'latency']
  }
};

const CHARTS_CONFIG = [
  {
    key: 'memory',
    title: 'Heap & System Memory Utilisation',
    yTitle: '% used',
    series: [
      { id: 'heap.usedPercent', label: 'Heap used %', color: '#0f62fe' },
      { id: 'os.memUsedPercent', label: 'System memory %', color: '#8a3ffc' }
    ]
  },
  {
    key: 'cpu',
    title: 'Liberty Process & Host CPU',
    yTitle: '% busy',
    series: [
      { id: 'cpu.processPercent', label: 'Process CPU %', color: '#0f62fe' },
      { id: 'cpu.systemPercent', label: 'System CPU %', color: '#8a3ffc' }
    ]
  },
  {
    key: 'threads',
    title: 'JVM Threads & Concurrency',
    yTitle: 'threads',
    series: [
      { id: 'threads.count', label: 'JVM Threads', color: '#0f62fe' },
      { id: 'executor.active', label: 'Active Executor Threads', color: '#007d79' }
    ]
  },
  {
    key: 'latency',
    title: 'Response Times & Latencies',
    yTitle: 'ms',
    series: [
      { id: 'probe.responseMs', label: 'Probe response', color: '#0f62fe' },
      { id: 'http.avgMs', label: 'Avg request', color: '#8a3ffc' },
      { id: 'jmx.responseMs', label: 'JMX response', color: '#007d79' }
    ]
  }
];

function getStatusColor(status) {
  switch (status) {
    case 'OK': return 'var(--cds-support-success, #198038)';
    case 'WARN': return 'var(--cds-support-warning, #b28600)';
    case 'CRIT': return 'var(--cds-support-error, #da1e28)';
    default: return 'var(--cds-support-unknown, #64748b)';
  }
}

function renderCircularGauge(pct, status = 'OK', size = 52, strokeWidth = 5) {
  const num = typeof pct === 'number' && Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (num / 100) * circumference;
  const color = getStatusColor(status);

  return `
    <div class="circular-gauge" style="width:${size}px; height:${size}px;">
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
        <circle cx="${size/2}" cy="${size/2}" r="${radius}" fill="none" stroke="#e0e0e0" stroke-width="${strokeWidth}" />
        <circle cx="${size/2}" cy="${size/2}" r="${radius}" fill="none" stroke="${color}" stroke-width="${strokeWidth}"
          stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"
          transform="rotate(-90 ${size/2} ${size/2})"
          style="transition: stroke-dashoffset 0.11s cubic-bezier(0.2, 0, 0.38, 0.9);"
        />
      </svg>
      <span class="circular-gauge__val" style="font-size: ${size <= 44 ? '0.6875rem' : '0.75rem'};">${Math.round(num)}%</span>
    </div>
  `;
}

// ---- Dashboard helpers (severity ordering, Carbon icons, tiles) ----------------------------------

const STATUS_RANK = { CRIT: 0, WARN: 1, OK: 2, UNKNOWN: 3 };
/** Comparator for anything with a .status: Critical, Warning, Healthy, then Not measured. */
function bySeverity(a, b) {
  return (STATUS_RANK[a.status] ?? 4) - (STATUS_RANK[b.status] ?? 4);
}

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'warn', label: 'Warnings' },
  { value: 'ok', label: 'Healthy' },
  { value: 'unknown', label: 'Unmeasured' }
];

// @carbon/icons-react: ChevronRight, Information, Search, Close (16px)
const CHEVRON_RIGHT = `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><polygon points="11,8 6,13 5.3,12.3 9.6,8 5.3,3.7 6,3"/></svg>`;
const INFORMATION_ICON = `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><polygon points="8.5,11 8.5,6.5 6.5,6.5 6.5,7.5 7.5,7.5 7.5,11 6,11 6,12 10,12 10,11"/><path d="M8,3.5c-0.4,0-0.8,0.3-0.8,0.8S7.6,5,8,5c0.4,0,0.8-0.3,0.8-0.8S8.4,3.5,8,3.5z"/><path d="M8,15c-3.9,0-7-3.1-7-7s3.1-7,7-7s7,3.1,7,7S11.9,15,8,15z M8,2C4.7,2,2,4.7,2,8s2.7,6,6,6s6-2.7,6-6S11.3,2,8,2z"/></svg>`;
const SEARCH_ICON = `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M15,14.3L10.7,10c1.9-2.3,1.6-5.8-0.7-7.7S4.2,0.7,2.3,3S0.7,8.8,3,10.7c2,1.7,5,1.7,7,0l4.3,4.3L15,14.3z M2,6.5C2,4,4,2,6.5,2S11,4,11,6.5S9,11,6.5,11S2,9,2,6.5z"/></svg>`;
const CLOSE_ICON = `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><polygon points="12 4.7 11.3 4 8 7.3 4.7 4 4 4.7 7.3 8 4 11.3 4.7 12 8 8.7 11.3 12 12 11.3 8.7 8"/></svg>`;

function escapeAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Carbon ProgressBar (small, no label row): the number is already shown as the tile's primary value. */
function renderProgressBar(pct, status = 'OK', label = '') {
  const num = typeof pct === 'number' && Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
  return `
    <div class="cds--progress-bar cds--progress-bar--small cds--progress-bar--${status}" role="progressbar"
         aria-label="${escapeAttr(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(num * 10) / 10}">
      <div class="cds--progress-bar__track"><div class="cds--progress-bar__bar" style="transform: scaleX(${num / 100});"></div></div>
    </div>
  `;
}

/** Progress bar for categories whose headline number is a percentage; same signal as the primary value. */
function renderCategoryBar(catId, grp, signalsMap) {
  let sig = null;
  if (catId === 'MEMORY') sig = signalsMap['heap.usedPercent'];
  else if (catId === 'CPU') sig = signalsMap['cpu.processPercent'];
  else if (catId === 'DISK') sig = grp.signals.find(x => x.id.startsWith('disk.') && x.unit === '%');
  else if (catId === 'POOLS') sig = grp.signals.find(x => x.unit === '%');
  if (!sig || sig.value === null || sig.value === undefined || !Number.isFinite(sig.value)) return '';
  return renderProgressBar(sig.value, sig.status || grp.status, sig.label);
}

/** One helper line for categories where nothing could be measured. */
function unmeasuredNote(catId, grp) {
  if (catId === 'POOLS') return 'No active data sources configured';
  const first = grp.signals.find(x => x.detail);
  return first ? first.detail : 'Not measured by this server';
}

function setOpenTip(id) {
  state.openTip = id;
  render();
}

/** Carbon Toggletip: information button + click/focus-triggered popover (Esc or outside click closes). */
function renderToggletip(id, title, body) {
  const open = state.openTip === id;
  return `
    <span class="cds--toggletip cds--toggletip--bottom-start${open ? ' cds--toggletip--open' : ''}" data-tip-id="${id}">
      <button type="button" class="cds--toggletip-button" data-tip-toggle="${id}" aria-expanded="${open}" aria-controls="tip-${id}" aria-label="About ${escapeAttr(title)}">${INFORMATION_ICON}</button>
      <span class="cds--toggletip-content" id="tip-${id}" role="group"${open ? '' : ' hidden'}>${escapeHtml(body)}</span>
    </span>
  `;
}

/**
 * Category ClickableTile. Carbon tiles must not contain nested interactive elements, but the Toggletip
 * button has to live next to the title, so the single navigation link is stretched over the tile instead.
 */
function renderCategoryTile(t) {
  const alert = t.status === 'WARN' || t.status === 'CRIT';
  return `
    <div class="cds--tile cds--tile--clickable category-card status-${t.status}${alert ? ' category-card--alert' : ''}">
      <span class="tile-chevron" aria-hidden="true">${CHEVRON_RIGHT}</span>
      <div class="category-card__header">
        <div class="category-card__icon-wrap">${t.icon}</div>
        <div class="category-card__title-wrap">
          <div class="category-card__title-row">
            <h3 class="category-card__title cds--heading-compact-02">
              <a href="#" class="tile-link" data-category-id="${t.id}" aria-label="${escapeAttr(t.label)}, ${STATUS_LABELS[t.status] || t.status}, ${escapeAttr(t.count)}. Open category">${t.label}</a>
            </h3>
            ${renderToggletip(`cat-${t.id}`, t.label, t.description)}
          </div>
          <span class="cds--helper-text-01">${t.count}</span>
        </div>
      </div>
      <div class="category-card__body">
        <div class="category-card__metric-row">
          <div class="category-card__primary-value cds--productive-heading-04">${t.primary}</div>
          ${t.graphic ? `<div class="category-card__graphic">${t.graphic}</div>` : ''}
        </div>
        ${t.bar}
        <div class="category-card__summary-text cds--helper-text-01">${t.sub}</div>
      </div>
      <div class="category-card__status">${renderStatusBadge(t.status)}</div>
    </div>
  `;
}

function renderMetricBar(pct, status = 'OK', height = 6) {
  const num = typeof pct === 'number' && Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
  const color = getStatusColor(status);
  return `
    <div class="metric-bar-track" style="height:${height}px;">
      <div class="metric-bar-fill" style="width:${num}%; background-color:${color};"></div>
    </div>
  `;
}

function renderMicroSparkline(history, signalId, width = 110, height = 32, strokeColor = '#0f62fe', gradientIdSuffix = '') {
  const points = [];
  for (const snap of (history || [])) {
    const sig = snap.signals?.find(x => x.id === signalId);
    if (sig && sig.value !== null && sig.value !== undefined && Number.isFinite(sig.value)) {
      points.push({ time: snap.timestamp, value: sig.value });
    }
  }

  if (points.length < 2) {
    return `<span class="sparkline-placeholder">Sampling...</span>`;
  }

  const times = points.map(p => p.time);
  const values = points.map(p => p.value);
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const timeSpan = maxTime === minTime ? 1 : maxTime - minTime;
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const valSpan = maxVal === minVal ? (maxVal === 0 ? 1 : maxVal * 0.2) : maxVal - minVal;

  const pad = 3;
  const w = width - pad * 2;
  const h = height - pad * 2;

  const getX = t => pad + ((t - minTime) / timeSpan) * w;
  const getY = v => pad + h - ((v - minVal) / valSpan) * h;

  let pathD = '';
  points.forEach((pt, idx) => {
    const x = getX(pt.time);
    const y = getY(pt.value);
    pathD += (idx === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
  });

  const lastX = getX(points[points.length - 1].time);

  return `
    <svg class="micro-sparkline-svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <path d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linejoin="miter" />
      <circle cx="${lastX}" cy="${getY(points[points.length - 1].value)}" r="2.5" fill="${strokeColor}" />
    </svg>
  `;
}

function renderSvgChart(history, config) {
  const height = 220;

  const seriesData = config.series.map(s => {
    const points = [];
    for (const snap of history) {
      const sig = snap.signals?.find(x => x.id === s.id);
      if (sig && sig.value !== null && sig.value !== undefined && Number.isFinite(sig.value)) {
        points.push({ time: snap.timestamp, value: sig.value });
      }
    }
    return { ...s, points };
  });

  const allPoints = seriesData.flatMap(s => s.points);
  if (allPoints.length === 0) {
    return `<div class="empty-state" style="height:${height}px; display:flex; align-items:center; justify-content:center;">No data collected yet</div>`;
  }

  const times = allPoints.map(p => p.time);
  const values = allPoints.map(p => p.value);

  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const timeSpan = maxTime === minTime ? 1 : maxTime - minTime;

  // Percentage charts use a fixed 0-100 axis; others scale to the data.
  const isPercent = config.yTitle.includes('%');
  const maxVal = isPercent ? 100 : Math.max(...values, 1);

  // The plot is drawn in a 0-100 x 0-100 coordinate space and stretched to fit.
  // Only lines live in the stretched SVG (non-scaling strokes); text is HTML so it never distorts.
  const getX = t => ((t - minTime) / timeSpan) * 100;
  const getY = v => 100 - (Math.min(Math.max(v, 0), maxVal) / maxVal) * 100;

  let gridSvg = '';
  let yLabelsHtml = '';
  const yTicks = 4;
  for (let i = 0; i <= yTicks; i++) {
    const val = (maxVal / yTicks) * i;
    const y = getY(val);
    const label = Number.isInteger(val) ? val : val.toFixed(1);
    gridSvg += `<line x1="0" y1="${y}" x2="100" y2="${y}" class="chart-grid-line"/>`;
    yLabelsHtml += `<span class="chart-y-label" style="top:${y}%">${label}</span>`;
  }

  const fmtTime = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const xLabelsHtml = `
    <span class="chart-x-label chart-x-label--start">${fmtTime(minTime)}</span>
    <span class="chart-x-label chart-x-label--end">${fmtTime(maxTime)}</span>`;

  let linesSvg = '';
  for (const s of seriesData) {
    if (s.points.length === 0) continue;
    let pathD = '';
    s.points.forEach((pt, idx) => {
      pathD += (idx === 0 ? `M ${getX(pt.time)} ${getY(pt.value)}` : ` L ${getX(pt.time)} ${getY(pt.value)}`);
    });
    linesSvg += `<path d="${pathD}" class="chart-line" stroke="${s.color}"/>`;
  }

  const legendHtml = config.series.map(s => `
    <span class="legend-item">
      <span class="legend-dot" style="background-color: ${s.color};"></span>
      <span>${s.label}</span>
    </span>
  `).join('');

  return `
    <div class="chart-card">
      <div class="chart-card__header">
        <span class="chart-card__title">${config.title}</span>
        <div class="chart-card__legend">${legendHtml}</div>
      </div>
      <div class="chart-svg-container" style="height:${height}px">
        <div class="chart-plot">
          <svg viewBox="0 0 100 100" class="chart-svg" preserveAspectRatio="none">
            ${gridSvg}
            <line x1="0" y1="100" x2="100" y2="100" class="chart-axis-line"/>
            ${linesSvg}
          </svg>
          ${yLabelsHtml}
          ${xLabelsHtml}
        </div>
      </div>
    </div>
  `;
}

function renderSparklineSvg(history, signalId, width = 560, height = 120) {
  const points = [];
  for (const snap of history) {
    const sig = snap.signals?.find(x => x.id === signalId);
    if (sig && sig.value !== null && sig.value !== undefined && Number.isFinite(sig.value)) {
      points.push({ time: snap.timestamp, value: sig.value });
    }
  }

  if (points.length < 2) {
    return `<div style="text-align:center; padding: 2rem; color:var(--cds-text-secondary);">History data collecting... (${points.length} sample)</div>`;
  }

  const times = points.map(p => p.time);
  const values = points.map(p => p.value);
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const timeSpan = maxTime === minTime ? 1 : maxTime - minTime;
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const valSpan = maxVal === minVal ? 1 : maxVal - minVal;

  const pad = 20;
  const w = width - pad * 2;
  const h = height - pad * 2;

  const getX = t => pad + ((t - minTime) / timeSpan) * w;
  const getY = v => pad + h - ((v - minVal) / valSpan) * h;

  let pathD = '';
  points.forEach((pt, idx) => {
    const x = getX(pt.time);
    const y = getY(pt.value);
    pathD += (idx === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
  });

  return `
    <svg viewBox="0 0 ${width} ${height}" style="width:100%; height:auto; max-height:${height}px;" preserveAspectRatio="xMidYMid meet">
      <line x1="${pad}" y1="${pad + h}" x2="${width - pad}" y2="${pad + h}" stroke="#e0e0e0" stroke-width="1"/>
      <path d="${pathD}" fill="none" stroke="#0f62fe" stroke-width="2.5" stroke-linejoin="miter"/>
      ${points.map(pt => `<circle cx="${getX(pt.time)}" cy="${getY(pt.value)}" r="3" fill="#0f62fe"/>`).join('')}
    </svg>
  `;
}

// ---------------------------------------------------------------------------------------------
// Server Logs & server.xml view
//
// render() rebuilds the whole page every 5 s, which would reset scroll position, text selection and
// the filter box. So this view lives in one persistent DOM node (logsViewEl) that render() re-attaches
// instead of rebuilding; its content is only touched when the data or the filters change.
// ---------------------------------------------------------------------------------------------
const LOG_LEVEL_RE = /^\[[^\]]+\]\s+\S+\s+\S+\s+([A-Z])\s/;
const logsState = {
  requested: false,
  log: null,
  xml: null,
  entries: [],
  logError: null,
  xmlError: null,
  ui: { level: 'ALL', text: '', lines: 300, auto: true, follow: true }
};
let logsViewEl = null;
const logsRenderKey = { log: '', xml: '' };

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Liberty line header: [date] threadId logger  X message, X = A/I/O/W/E/F/R/D... Other lines continue the previous entry. */
function parseLogLines(lines) {
  let level = 'I';
  return lines.map(text => {
    const m = LOG_LEVEL_RE.exec(text);
    if (m) level = m[1];
    return { text, level };
  });
}

function levelClass(level) {
  if (level === 'E' || level === 'F') return 'err';
  if (level === 'W' || level === 'R') return 'warn';
  return 'info';
}

function visibleLogEntries() {
  const { level, text } = logsState.ui;
  const needle = text.trim().toLowerCase();
  return logsState.entries.filter(e => {
    const c = levelClass(e.level);
    if (level === 'ERR' && c !== 'err') return false;
    if (level === 'WARN' && c === 'info') return false;
    return !needle || e.text.toLowerCase().includes(needle);
  });
}

/** Minimal XML syntax highlighting; returns one HTML string per source line (spans never cross lines). */
function highlightXml(src) {
  const re = /(<!--[\s\S]*?-->)|(<\?[\s\S]*?\?>)|(<\/?[\w:.-]+)|([\w:.-]+)(\s*=\s*)("[^"]*"|'[^']*')|(\/?>)/g;
  const span = (cls, txt) => txt.split('\n').map(p => `<span class="${cls}">${escapeHtml(p)}</span>`).join('\n');
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(src)) !== null) {
    out += escapeHtml(src.slice(last, m.index));
    if (m[1] || m[2]) out += span('x-comment', m[0]);
    else if (m[3]) out += span('x-tag', m[3]);
    else if (m[4]) out += `<span class="x-attr">${escapeHtml(m[4])}</span>${escapeHtml(m[5])}${span('x-val', m[6])}`;
    else out += span('x-tag', m[7]);
    last = re.lastIndex;
  }
  out += escapeHtml(src.slice(last));
  return out.split('\n');
}

function formatLogTime(ms) {
  return ms ? new Date(ms).toLocaleTimeString() : '';
}

function buildLogsView() {
  const ui = logsState.ui;
  const el = document.createElement('div');
  el.id = 'logs-view';
  el.className = 'logs-view';
  el.innerHTML = `
    <section class="log-panel" aria-label="messages.log">
      <header class="log-panel__header">
        <div class="log-panel__titles">
          <h3 class="log-panel__title">messages.log</h3>
          <div class="log-panel__meta" id="log-meta"></div>
        </div>
        <div class="log-panel__actions">
          <button type="button" class="btn btn-ghost btn-sm" id="log-refresh">Refresh</button>
          <button type="button" class="btn btn-ghost btn-sm" id="log-copy">Copy</button>
        </div>
      </header>
      <div class="log-toolbar">
        <select id="log-level" class="form-select log-toolbar__select" aria-label="Log level filter">
          <option value="ALL">All levels</option>
          <option value="WARN">Warnings and errors</option>
          <option value="ERR">Errors only</option>
        </select>
        <input type="text" id="log-filter" class="form-input log-toolbar__filter" placeholder="Filter lines" aria-label="Filter log lines">
        <select id="log-lines" class="form-select log-toolbar__select" aria-label="Number of lines">
          <option value="100">Last 100</option>
          <option value="300">Last 300</option>
          <option value="1000">Last 1000</option>
          <option value="2000">Last 2000</option>
        </select>
        <label class="form-checkbox-label"><input type="checkbox" class="form-checkbox" id="log-auto"> Auto-refresh</label>
        <label class="form-checkbox-label"><input type="checkbox" class="form-checkbox" id="log-follow"> Follow tail</label>
        <span class="log-count" id="log-count"></span>
      </div>
      <div class="log-body" id="log-body" tabindex="0" role="log" aria-live="off" aria-label="messages.log lines"></div>
    </section>

    <section class="log-panel" aria-label="server.xml">
      <header class="log-panel__header">
        <div class="log-panel__titles">
          <h3 class="log-panel__title">server.xml <span class="log-badge" id="xml-badge" hidden>secrets masked</span></h3>
          <div class="log-panel__meta" id="xml-meta"></div>
        </div>
        <div class="log-panel__actions">
          <button type="button" class="btn btn-ghost btn-sm" id="xml-copy">Copy</button>
        </div>
      </header>
      <div class="log-body xml-body" id="xml-body" tabindex="0" role="region" aria-label="server.xml content"></div>
    </section>
  `;

  const q = s => el.querySelector(s);
  q('#log-level').value = ui.level;
  q('#log-filter').value = ui.text;
  q('#log-lines').value = String(ui.lines);
  q('#log-auto').checked = ui.auto;
  q('#log-follow').checked = ui.follow;

  q('#log-level').addEventListener('change', e => { ui.level = e.target.value; updateLogPanel(); });
  q('#log-filter').addEventListener('input', e => { ui.text = e.target.value; updateLogPanel(); });
  q('#log-lines').addEventListener('change', e => { ui.lines = parseInt(e.target.value, 10) || 300; fetchLogs(); });
  q('#log-auto').addEventListener('change', e => { ui.auto = e.target.checked; });
  q('#log-follow').addEventListener('change', e => {
    ui.follow = e.target.checked;
    if (ui.follow) { const b = q('#log-body'); b.scrollTop = b.scrollHeight; }
  });
  q('#log-refresh').addEventListener('click', loadLogsAndXml);

  // Scrolling away from the bottom pauses "Follow tail"; returning to the bottom resumes it.
  q('#log-body').addEventListener('scroll', () => {
    const b = q('#log-body');
    const atBottom = b.scrollHeight - b.scrollTop - b.clientHeight < 24;
    if (atBottom !== ui.follow) {
      ui.follow = atBottom;
      q('#log-follow').checked = atBottom;
    }
  });

  const copy = (btn, text) => {
    navigator.clipboard.writeText(text).then(() => {
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
    });
  };
  q('#log-copy').addEventListener('click', () => copy(q('#log-copy'), visibleLogEntries().map(e => e.text).join('\n')));
  q('#xml-copy').addEventListener('click', () => {
    if (logsState.xml && logsState.xml.available) copy(q('#xml-copy'), logsState.xml.content);
  });
  return el;
}

function logsMessage(title, detail) {
  return `<div class="log-empty"><strong>${escapeHtml(title)}</strong>${detail ? `<p>${escapeHtml(detail)}</p>` : ''}</div>`;
}

function updateLogPanel() {
  if (!logsViewEl) return;
  const q = s => logsViewEl.querySelector(s);
  const body = q('#log-body');
  const meta = q('#log-meta');
  const count = q('#log-count');
  const d = logsState.log;

  const showMessage = (title, detail, metaText) => {
    logsRenderKey.log = '';
    meta.textContent = metaText || '';
    count.textContent = '';
    body.innerHTML = logsMessage(title, detail);
  };

  if (logsState.logError && !d) return showMessage('Cannot load messages.log', logsState.logError);
  if (!d) return showMessage('Loading messages.log…');
  if (!d.available) return showMessage('messages.log is not available', d.reason, d.path);

  meta.textContent = `${d.path} · ${formatBytes(d.sizeBytes)} · modified ${formatLogTime(d.lastModified)}`;
  const vis = visibleLogEntries();
  count.textContent = `${vis.length} of ${logsState.entries.length} lines${d.truncated ? ' (tail of file)' : ''}`;

  const ui = logsState.ui;
  const key = [d.lastModified, d.sizeBytes, logsState.entries.length, ui.level, ui.text, ui.lines].join('|');
  if (key === logsRenderKey.log) return;
  logsRenderKey.log = key;

  body.innerHTML = vis.length
    ? vis.map(e => `<div class="log-line log-line--${levelClass(e.level)}">${escapeHtml(e.text) || '&nbsp;'}</div>`).join('')
    : logsMessage('No lines match the current filter');
  if (ui.follow) body.scrollTop = body.scrollHeight;
}

function updateXmlPanel() {
  if (!logsViewEl) return;
  const q = s => logsViewEl.querySelector(s);
  const body = q('#xml-body');
  const meta = q('#xml-meta');
  const badge = q('#xml-badge');
  const d = logsState.xml;

  const showMessage = (title, detail, metaText) => {
    logsRenderKey.xml = '';
    badge.hidden = true;
    meta.textContent = metaText || '';
    body.innerHTML = logsMessage(title, detail);
  };

  if (logsState.xmlError && !d) return showMessage('Cannot load server.xml', logsState.xmlError);
  if (!d) return showMessage('Loading server.xml…');
  if (!d.available) return showMessage('server.xml is not available', d.reason, d.path);

  badge.hidden = !d.redacted;
  meta.textContent = `${d.path} · modified ${formatLogTime(d.lastModified)}`;
  const key = d.lastModified + '|' + d.content.length;
  if (key === logsRenderKey.xml) return;
  logsRenderKey.xml = key;

  const scroll = body.scrollTop;
  body.innerHTML = highlightXml(d.content)
    .map((html, i) => `<div class="xml-line"><span class="xml-ln">${i + 1}</span><span class="xml-code">${html || '&nbsp;'}</span></div>`)
    .join('');
  body.scrollTop = scroll;
}

function updateLogsView() {
  updateLogPanel();
  updateXmlPanel();
}

async function fetchLogs() {
  const sid = state.selectedServerId;
  try {
    const r = await fetch(withServer('/api/logs?lines=' + logsState.ui.lines, sid));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    if (sid !== state.selectedServerId) return; // user switched server while this was in flight
    logsState.logError = null;
    logsState.log = d;
    logsState.entries = d.available ? parseLogLines(d.lines || []) : [];
  } catch (e) {
    if (sid !== state.selectedServerId) return;
    logsState.logError = e.message || 'request failed';
  }
  updateLogPanel();
}

async function fetchServerXml() {
  const sid = state.selectedServerId;
  try {
    const r = await fetch(withServer('/api/server-xml', sid));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const x = await r.json();
    if (sid !== state.selectedServerId) return;
    logsState.xml = x;
    logsState.xmlError = null;
  } catch (e) {
    if (sid !== state.selectedServerId) return;
    logsState.xmlError = e.message || 'request failed';
  }
  updateXmlPanel();
}

/** Adds ?server=<id> (the server whose details are open) to an API url; unchanged on the home page. */
function withServer(url, sid = state.selectedServerId) {
  if (!sid) return url;
  return url + (url.includes('?') ? '&' : '?') + 'server=' + encodeURIComponent(sid);
}

function loadLogsAndXml() {
  return Promise.all([fetchLogs(), fetchServerXml()]);
}

function captureLogScroll() {
  if (!logsViewEl || !logsViewEl.isConnected) return null;
  const active = document.activeElement;
  const focused = active && logsViewEl.contains(active) && active.id ? active : null;
  return {
    log: logsViewEl.querySelector('#log-body').scrollTop,
    xml: logsViewEl.querySelector('#xml-body').scrollTop,
    focusId: focused ? focused.id : null,
    selStart: focused && typeof focused.selectionStart === 'number' ? focused.selectionStart : null,
    selEnd: focused && typeof focused.selectionEnd === 'number' ? focused.selectionEnd : null
  };
}

/** True while the user has text selected inside the logs view (so a background refresh must not wipe it). */
function logsSelectionActive() {
  if (state.activeCategory !== 'LOGS' || !logsViewEl || !logsViewEl.isConnected) return false;
  const sel = window.getSelection();
  return !!sel && !sel.isCollapsed && logsViewEl.contains(sel.anchorNode);
}

/** Called by render() after the page HTML is replaced: put the persistent logs node back in its slot. */
function attachLogsView(prevScroll) {
  if (state.activeCategory !== 'LOGS') {
    logsState.requested = false;
    return;
  }
  const slot = document.getElementById('logs-view-slot');
  if (!slot) return;
  const fresh = !logsViewEl;
  if (fresh) logsViewEl = buildLogsView();
  slot.replaceWith(logsViewEl);
  if (fresh) updateLogsView();
  if (prevScroll) {
    const logBody = logsViewEl.querySelector('#log-body');
    logBody.scrollTop = logsState.ui.follow ? logBody.scrollHeight : prevScroll.log;
    logsViewEl.querySelector('#xml-body').scrollTop = prevScroll.xml;
    if (prevScroll.focusId) {
      const f = logsViewEl.querySelector('#' + prevScroll.focusId);
      if (f) {
        f.focus({ preventScroll: true });
        if (prevScroll.selStart !== null && f.setSelectionRange) {
          try { f.setSelectionRange(prevScroll.selStart, prevScroll.selEnd); } catch (e) { /* not a text input */ }
        }
      }
    }
  }
  if (!logsState.requested) {
    logsState.requested = true;
    loadLogsAndXml();
  }
}

setInterval(() => {
  if (state.view === 'server' && state.activeCategory === 'LOGS' && logsState.ui.auto && !document.hidden && !state.showConfigModal) {
    loadLogsAndXml();
  }
}, 5000);

// Global State
let state = {
  // 'home' = one tile per Liberty server; 'server' = the detail dashboard of selectedServerId
  view: 'home',
  servers: null, // null until the first /api/servers answer
  selectedServerId: null,
  showAddModal: false,
  addForm: { name: '', baseUrl: 'https://', user: 'monitor', password: '', insecureTls: false, appProbeUrl: '', messagesLog: '', diskPaths: '' },
  addAdvanced: false,
  addFeedback: null,
  isTestingAdd: false,
  isAddingServer: false,
  categories: [],
  server: null,
  apps: null, // /api/applications answer of the open server; null until the first one arrives
  history: [],
  filterText: '',
  statusFilter: 'all',
  openTip: null,
  error: null,
  configData: null,
  formState: {
    selectedPreset: 'local-demo-9444',
    baseUrl: 'https://localhost:9444',
    user: 'monitor',
    password: '',
    insecureTls: true,
    appProbeUrl: 'http://localhost:9081/sample/',
    messagesLog: '',
    diskPaths: '',
    showAdvanced: false,
    showServerXmlHelp: true,
    configCollapsed: true
  },
  activeCategory: null,
  selectedSignal: null,
  showConfigModal: false,
  testFeedback: null,
  isTesting: false,
  isConnecting: false,
  readmeContent: null,
  readmeSection: 0  // active section index
};

function getCategorySummary(catId, signalsMap, signals, reachable) {
  switch (catId) {
    case 'AVAILABILITY': {
      const jmx = signalsMap['jmx.responseMs'];
      const probe = signalsMap['probe.responseMs'];
      const ready = signalsMap['health.ready'];
      const primary = reachable ? (ready && ready.value === 1 ? 'Ready & Active' : 'Online') : 'Unreachable';
      const sub = `JMX Ping: ${formatSignal(jmx || { unit: 'ms', value: 0 })} • Probe: ${formatSignal(probe || { unit: 'ms', value: 0 })}`;
      return { primary, sub };
    }
    case 'MEMORY': {
      const heapPct = signalsMap['heap.usedPercent'];
      const heapUsed = signalsMap['heap.usedBytes'];
      const heapMax = signalsMap['heap.maxBytes'];
      const primary = heapPct ? formatSignal(heapPct) : '0%';
      const sub = `Used: ${formatSignal(heapUsed || { unit: 'bytes', value: 0 })} / ${formatSignal(heapMax || { unit: 'bytes', value: 0 })}`;
      return { primary, sub };
    }
    case 'CPU': {
      const proc = signalsMap['cpu.processPercent'];
      const sys = signalsMap['cpu.systemPercent'];
      const load = signalsMap['cpu.load1m'];
      const primary = proc ? formatSignal(proc) : '0%';
      const sub = `Host System: ${formatSignal(sys || { unit: '%', value: 0 })} • Load: ${formatSignal(load || { unit: '', value: 0 })}`;
      return { primary, sub };
    }
    case 'DISK': {
      const diskSigs = signals.filter(s => s.id.startsWith('disk.'));
      const primary = diskSigs.length > 0 ? formatSignal(diskSigs[0]) : 'Monitored';
      const sub = `${diskSigs.length} partition mount path(s) checked`;
      return { primary, sub };
    }
    case 'THREADS': {
      const threads = signalsMap['threads.count'];
      const active = signalsMap['executor.active'];
      const execPct = signalsMap['executor.percent'];
      const primary = `${formatSignal(threads || { unit: 'count', value: 0 })}`;
      const sub = `Active: ${formatSignal(active || { unit: 'count', value: 0 })} (${formatSignal(execPct || { unit: '%', value: 0 })})`;
      return { primary, sub };
    }
    case 'REQUESTS': {
      const reqs = signalsMap['http.requests'];
      const avg = signalsMap['http.avgMs'];
      const errs = signalsMap['http.errorPercent'];
      const primary = `${formatSignal(reqs || { unit: 'count', value: 0 })} reqs`;
      const sub = `Avg: ${formatSignal(avg || { unit: 'ms', value: 0 })} • 5xx Errors: ${formatSignal(errs || { unit: '%', value: 0 })}`;
      return { primary, sub };
    }
    case 'POOLS': {
      const poolSigs = signals.filter(s => s.id.startsWith('pool.'));
      const primary = poolSigs.length > 0 ? formatSignal(poolSigs[0]) : '0 in use';
      const sub = poolSigs.length > 0 ? `${poolSigs.length} pool metrics monitored` : 'No data source pools active';
      return { primary, sub };
    }
    case 'SESSIONS': {
      const active = signalsMap['sessions.active'];
      const live = signalsMap['sessions.live'];
      const primary = `${formatSignal(active || { unit: 'count', value: 0 })} active`;
      const sub = `Live cached in memory: ${formatSignal(live || { unit: 'count', value: 0 })}`;
      return { primary, sub };
    }
    case 'STARTUP': {
      const uptime = signalsMap['uptime.ms'];
      const dur = signalsMap['startup.durationMs'];
      const primary = `${formatSignal(uptime || { unit: 'ms', value: 0 })}`;
      const sub = dur && dur.value ? `Startup time: ${formatSignal(dur)}` : 'Uptime elapsed';
      return { primary, sub };
    }
    case 'TRENDS': {
      return {
        primary: `${state.history.length} snapshots`,
        sub: 'Live 5s rolling telemetry timeline'
      };
    }
    default:
      return { primary: 'Active', sub: 'Category telemetry' };
  }
}

function renderCategoryGraphic(catId, grp, signalsMap, history) {
  switch (catId) {
    case 'AVAILABILITY': {
      const probe = signalsMap['probe.responseMs'];
      if (probe && history && history.length >= 2) {
        return renderMicroSparkline(history, 'probe.responseMs', 110, 32, '#0f62fe', 'cat-avail');
      }
      return '';
    }
    // MEMORY / CPU / DISK / POOLS: percentage categories use renderCategoryBar (a ProgressBar of the same value)
    case 'THREADS': {
      const threads = signalsMap['threads.count'];
      if (threads && history && history.length >= 2) {
        return renderMicroSparkline(history, 'threads.count', 110, 32, '#007d79', 'cat-threads');
      }
      return '';
    }
    case 'REQUESTS': {
      const lat = signalsMap['probe.responseMs'] || signalsMap['http.avgMs'];
      if (lat && history && history.length >= 2) {
        return renderMicroSparkline(history, lat.id, 110, 32, '#8a3ffc', 'cat-reqs');
      }
      return '';
    }
    case 'SESSIONS': {
      const sessActive = signalsMap['sessions.active'];
      if (sessActive && sessActive.value !== null && history && history.length >= 2) {
        return renderMicroSparkline(history, 'sessions.active', 110, 32, '#ee538b', 'cat-sess');
      }
      return '';
    }
    case 'TRENDS': {
      if (history && history.length >= 2) {
        return renderMicroSparkline(history, 'heap.usedPercent', 110, 32, '#0f62fe', 'cat-trends');
      }
      return '';
    }
    default:
      return '';
  }
}

async function fetchConfig() {
  const sid = state.selectedServerId;
  try {
    const res = await fetch(withServer('/api/config', sid));
    if (res.ok) {
      const cfg = await res.json();
      if (sid !== state.selectedServerId) return;
      state.configData = cfg;
      if (state.configData.active) {
        const a = state.configData.active;
        state.formState.baseUrl = a.baseUrl || 'https://localhost:9444';
        state.formState.user = a.user || 'monitor';
        state.formState.insecureTls = a.insecureTls !== false;
        state.formState.appProbeUrl = a.appProbeUrl || '';
        state.formState.messagesLog = a.messagesLog || '';
        state.formState.diskPaths = (a.diskPaths || []).join(', ');
      }
    }
  } catch (e) {
    console.error('Failed to load config:', e);
  }
}

async function fetchData() {
  const view = state.view;
  if (view === 'architecture' || view === 'readme') return; // static pages: nothing to poll
  const sid = state.selectedServerId;
  const stale = () => state.view !== view || state.selectedServerId !== sid; // user navigated while we waited
  try {
    if (view === 'home') {
      const res = await fetch('/api/servers');
      if (!res.ok) throw new Error(`Server returned status ${res.status}`);
      const list = await res.json();
      if (stale()) return;
      state.servers = list;
      state.error = null;
    } else {
      if (state.categories.length === 0) {
        const catRes = await fetch('/api/categories');
        if (catRes.ok) state.categories = await catRes.json();
      }

      if (!state.configData) {
        await fetchConfig();
      }

      const [srvRes, histRes] = await Promise.all([
        fetch(withServer('/api/server', sid)),
        fetch(withServer('/api/history', sid))
      ]);

      if (!srvRes.ok || !histRes.ok) {
        throw new Error(`Server returned status ${srvRes.status}`);
      }

      const server = await srvRes.json();
      const history = await histRes.json();
      let apps = null;
      try {
        const appsRes = await fetch(withServer('/api/applications', sid));
        if (appsRes.ok) apps = await appsRes.json();
      } catch (e) {
        // the applications tile reports "not available"; the rest of the dashboard keeps working
      }
      if (stale()) return;
      state.server = server;
      state.history = history;
      state.apps = apps;
      state.error = null;

      // Refresh selected signal if modal is open
      if (state.selectedSignal) {
        const updated = state.server.current?.signals?.find(s => s.id === state.selectedSignal.id);
        if (updated) state.selectedSignal = updated;
      }
    }
  } catch (err) {
    if (stale()) return;
    state.error = err.message || 'Cannot reach the backend';
  }
  // Background refresh: skip the redraw while the user is selecting log text or typing in the add-server
  // form (state is already updated; the next render shows it).
  if (!logsSelectionActive() && !state.showAddModal) render();
}

async function handleTestConnection() {
  state.isTesting = true;
  state.testFeedback = { status: 'info', message: 'Testing connection to Liberty...' };
  render();

  try {
    const payload = {
      baseUrl: state.formState.baseUrl,
      user: state.formState.user,
      password: state.formState.password,
      insecureTls: state.formState.insecureTls,
      appProbeUrl: state.formState.appProbeUrl,
      messagesLog: state.formState.messagesLog,
      diskPaths: state.formState.diskPaths ? state.formState.diskPaths.split(',').map(s => s.trim()).filter(Boolean) : []
    };

    const res = await fetch(withServer('/api/config/test'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    state.testFeedback = {
      status: data.ok ? 'success' : 'error',
      message: data.message
    };
  } catch (err) {
    state.testFeedback = {
      status: 'error',
      message: 'Failed to test connection: ' + err.message
    };
  } finally {
    state.isTesting = false;
    render();
  }
}

async function handleConnect() {
  state.isConnecting = true;
  state.testFeedback = { status: 'info', message: 'Applying configuration...' };
  render();

  try {
    const payload = {
      baseUrl: state.formState.baseUrl,
      user: state.formState.user,
      password: state.formState.password,
      insecureTls: state.formState.insecureTls,
      appProbeUrl: state.formState.appProbeUrl,
      messagesLog: state.formState.messagesLog,
      diskPaths: state.formState.diskPaths ? state.formState.diskPaths.split(',').map(s => s.trim()).filter(Boolean) : []
    };

    const res = await fetch(withServer('/api/config'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      throw new Error(`HTTP error ${res.status}`);
    }

    state.testFeedback = {
      status: 'success',
      message: `Now monitoring ${state.formState.baseUrl}`
    };
    await fetchData();
  } catch (err) {
    state.testFeedback = {
      status: 'error',
      message: 'Failed to apply configuration: ' + err.message
    };
    render();
  } finally {
    state.isConnecting = false;
  }
}

function renderSignalModal(sig) {
  if (!sig) return '';

  const meta = SIGNAL_METADATA[sig.id] || {
    source: 'JMX Metric',
    description: 'Liberty runtime telemetry signal.',
    thresholds: 'Evaluated by MonitorService'
  };

  const categoriesMap = Object.fromEntries(state.categories.map(c => [c.id, c.label]));
  const catLabel = categoriesMap[sig.category] || sig.category;

  return `
    <div class="modal-backdrop" id="signal-modal-backdrop">
      <div class="modal-container" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-header">
          <div class="modal-title-group">
            <span class="cds--label" style="text-transform:uppercase;">${catLabel} Signal Details</span>
            <h2 id="modal-title" class="cds--productive-heading-04">${sig.label}</h2>
            <div style="margin-top: 0.25rem;">${renderStatusBadge(sig.status)}</div>
          </div>
          <button type="button" class="modal-close-btn" id="modal-close-btn" title="Close (ESC)">✕</button>
        </div>

        <div class="modal-body">
          <div class="detail-kpi-grid">
            <div class="detail-kpi-box">
              <div class="detail-kpi-box__label">Formatted Value</div>
              <div class="detail-kpi-box__value">${formatSignal(sig)}</div>
            </div>
            <div class="detail-kpi-box">
              <div class="detail-kpi-box__label">Raw Value</div>
              <div class="detail-kpi-box__value">${sig.value !== null && sig.value !== undefined ? sig.value : '—'}</div>
            </div>
            <div class="detail-kpi-box">
              <div class="detail-kpi-box__label">Unit</div>
              <div class="detail-kpi-box__value">${sig.unit || 'scalar'}</div>
            </div>
          </div>

          <div>
            <div class="detail-section-title">Description & Function</div>
            <p class="cds--body-01" style="color:var(--cds-text-primary); margin-bottom: 0.5rem;">${meta.description}</p>
            ${sig.detail ? `<p class="cds--helper-text" style="color:var(--cds-text-secondary);">${sig.detail}</p>` : ''}
          </div>

          <div>
            <div class="detail-section-title">Telemetry Origin & Thresholds</div>
            <table class="detail-info-table">
              <tbody>
                <tr>
                  <th>Signal ID</th>
                  <td><code>${sig.id}</code></td>
                </tr>
                <tr>
                  <th>Source / MBean</th>
                  <td><div class="code-snippet">${meta.source}</div></td>
                </tr>
                <tr>
                  <th>Threshold Rule</th>
                  <td>${meta.thresholds}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div>
            <div class="detail-section-title">Recent Trend History</div>
            <div class="detail-sparkline-card">
              ${renderSparklineSvg(state.history, sig.id)}
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="modal-copy-btn">Copy JSON</button>
          <button type="button" class="btn btn-primary" id="modal-close-action-btn">Done</button>
        </div>
      </div>
    </div>
  `;
}

const SERVER_XML_SNIPPET = `&lt;server&gt;
  &lt;featureManager&gt;
    &lt;feature&gt;restConnector-2.0&lt;/feature&gt;   &lt;!-- JMX over HTTPS --&gt;
    &lt;feature&gt;monitor-1.0&lt;/feature&gt;           &lt;!-- performance MXBeans --&gt;
    &lt;feature&gt;mpHealth-3.1&lt;/feature&gt;          &lt;!-- /health/* --&gt;
    &lt;feature&gt;requestTiming-1.0&lt;/feature&gt;     &lt;!-- slow/hung requests --&gt;
  &lt;/featureManager&gt;

  &lt;httpEndpoint id="defaultHttpEndpoint"
                host="*" httpPort="9081" httpsPort="9444"/&gt;
  &lt;keyStore id="defaultKeyStore" password="\${env.LIBERTY_KEYSTORE_PASSWORD}"/&gt;

  &lt;basicRegistry id="basic" realm="LibertyMonitorRealm"&gt;
    &lt;user name="monitor" password="\${env.LIBERTY_PASSWORD}"/&gt;
  &lt;/basicRegistry&gt;
  &lt;reader-role&gt;
    &lt;user&gt;monitor&lt;/user&gt;
  &lt;/reader-role&gt;

  &lt;requestTiming slowRequestThreshold="2s" hungRequestThreshold="1m"/&gt;
&lt;/server&gt;`;

function renderServerXmlHelp() {
  const open = state.formState.showServerXmlHelp;
  return `
    <div class="serverxml-help">
      <button type="button" class="advanced-toggle" id="serverxml-help-toggle-btn" aria-expanded="${open}">
        ${open ? '▼ Hide' : '▶ Show'} required Liberty server.xml configuration
      </button>
      <div class="serverxml-help__body ${open ? '' : 'collapsed'}" id="serverxml-help-panel">
        <p class="serverxml-help__intro">
          The monitored Liberty server must expose the following, otherwise the matching signals show as UNKNOWN.
        </p>
        <table class="serverxml-help__table">
          <thead><tr><th>server.xml element</th><th>Needed for</th></tr></thead>
          <tbody>
            <tr><td><code>restConnector-2.0</code></td><td>Mandatory. JMX over HTTPS (<code>/IBMJMXConnectorREST</code>): memory, CPU, GC, threads, uptime.</td></tr>
            <tr><td><code>monitor-1.0</code></td><td>Thread pool, HTTP request, connection pool and session statistics (<code>WebSphere:type=*Stats</code> MXBeans).</td></tr>
            <tr><td><code>mpHealth-3.1</code> (or any mpHealth)</td><td><code>/health/started</code>, <code>/health/live</code>, <code>/health/ready</code> availability probes.</td></tr>
            <tr><td><code>requestTiming-1.0</code> + <code>&lt;requestTiming&gt;</code></td><td>Slow and hung request counts.</td></tr>
            <tr><td><code>&lt;httpEndpoint httpsPort="…"/&gt;</code> + <code>&lt;keyStore&gt;</code></td><td>HTTPS port matching the Base URL above. The keystore needs a password.</td></tr>
            <tr><td><code>&lt;basicRegistry&gt;</code> + <code>&lt;reader-role&gt;</code> (or <code>administrator-role</code>)</td><td>The Username / Password above. A read-only user is enough; the monitor only issues GET requests.</td></tr>
          </tbody>
        </table>
        <p class="serverxml-help__label">Minimal example</p>
        <pre class="serverxml-help__code"><code>${SERVER_XML_SNIPPET}</code></pre>
        <ul class="serverxml-help__notes">
          <li>Set <code>LIBERTY_PASSWORD</code> and <code>LIBERTY_KEYSTORE_PASSWORD</code> in the Liberty process environment (or use your own credentials) instead of hard-coding passwords.</li>
          <li>Use <code>host="*"</code> (or the server's hostname) in <code>httpEndpoint</code> if the monitor runs on a different machine; <code>localhost</code> only accepts local connections.</li>
          <li>Session statistics require web applications that use HTTP sessions; they are reported by <code>monitor-1.0</code>.</li>
          <li><strong>Local files only:</strong> the <em>messages.log</em> and <em>server.xml</em> viewers, and Disk paths, read the file system of the machine where this monitor runs. Leave them empty for remote servers.</li>
          <li>The self-signed certificate generated by Liberty requires <em>Accept self-signed SSL</em>; use a trusted certificate in production.</li>
        </ul>
      </div>
    </div>
  `;
}

function renderConfigModal() {
  const presets = (state.configData && state.configData.presets) || [
    { id: 'local-demo-9444', name: 'Local Demo Server (monitor-demo on https://localhost:9444)', baseUrl: 'https://localhost:9444', user: 'monitor', insecureTls: true },
    { id: 'local-9443', name: 'Local Liberty Server (Default HTTPS on https://localhost:9443)', baseUrl: 'https://localhost:9443', user: 'monitor', insecureTls: true },
    { id: 'custom', name: 'Custom / Remote Liberty Server', baseUrl: 'https://', user: 'monitor', insecureTls: false }
  ];

  const connectedServer = (state.server && state.server.connectedServer) || state.formState.baseUrl || 'https://localhost:9444';

  return `
    <div class="modal-backdrop" id="config-modal-backdrop">
      <div class="modal-container" role="dialog" aria-modal="true" aria-labelledby="config-modal-title" style="max-width: 760px;">
        <div class="modal-header">
          <div class="modal-title-group">
            <span class="cds--label" style="text-transform:uppercase;">Liberty Connection</span>
            <h2 id="config-modal-title" class="cds--productive-heading-04" style="display:flex; align-items:center; gap:0.5rem;">
              <svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor">
                <path d="M29.71 13.29l-3.29-.55a11.83 11.83 0 0 0-1.42-3.43l1.86-2.79a1 1 0 0 0-.12-1.3l-2.42-2.42a1 1 0 0 0-1.3-.12l-2.79 1.86a11.83 11.83 0 0 0-3.43-1.42L16.25 0h-3.5l-.55 3.29a11.83 11.83 0 0 0-3.43 1.42L5.98 2.85a1 1 0 0 0-1.3.12L2.26 5.39a1 1 0 0 0-.12 1.3l1.86 2.79a11.83 11.83 0 0 0-1.42 3.43L0 13.46v3.5l3.29.55a11.83 11.83 0 0 0 1.42 3.43l-1.86 2.79a1 1 0 0 0 .12 1.3l2.42 2.42a1 1 0 0 0 1.3.12l2.79-1.86a11.83 11.83 0 0 0 3.43 1.42l.55 3.29h3.5l.55-3.29a11.83 11.83 0 0 0 3.43-1.42l2.79 1.86a1 1 0 0 0 1.3-.12l2.42-2.42a1 1 0 0 0 .12-1.3l-1.86-2.79a11.83 11.83 0 0 0 1.42-3.43l3.29-.55v-3.5zm-15.21 7.21a4.5 4.5 0 1 1 4.5-4.5 4.5 4.5 0 0 1-4.5 4.5z"/>
              </svg>
              Connection Configuration
            </h2>
            <div style="font-size: 0.8125rem; color: var(--cds-text-secondary); margin-top: 0.25rem;">
              Current target: <code style="background-color:#e0e0e0; padding:2px 6px;">${connectedServer}</code>
            </div>
          </div>
          <button type="button" class="modal-close-btn" id="config-modal-close-btn" title="Close (ESC)">✕</button>
        </div>

        <div class="modal-body">
          <div class="form-grid">
            <div class="form-group" style="grid-column: 1 / -1;">
              <label class="form-label" for="preset-select">Server Preset / Saved Server</label>
              <select class="form-select" id="preset-select">
                ${presets.map(p => `
                  <option value="${p.id}" ${state.formState.selectedPreset === p.id ? 'selected' : ''}>
                    ${p.name}
                  </option>
                `).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="cfg-base-url">Liberty Base URL (HTTPS or HTTP)</label>
              <input type="text" id="cfg-base-url" class="form-input" placeholder="https://localhost:9444" value="${state.formState.baseUrl}">
            </div>

            <div class="form-group">
              <label class="form-label" for="cfg-user">Username</label>
              <input type="text" id="cfg-user" class="form-input" placeholder="monitor" value="${state.formState.user}">
            </div>

            <div class="form-group">
              <label class="form-label" for="cfg-password">Password</label>
              <input type="password" id="cfg-password" class="form-input" placeholder="Enter password" value="${state.formState.password}">
            </div>

            <div class="form-group" style="display:flex; align-items:flex-end;">
              <label class="form-checkbox-label" style="margin-bottom: 0.5rem;">
                <input type="checkbox" id="cfg-insecure-tls" class="form-checkbox" ${state.formState.insecureTls ? 'checked' : ''}>
                <span>Accept self-signed SSL (Insecure TLS)</span>
              </label>
            </div>
          </div>

          <button type="button" class="advanced-toggle" id="advanced-toggle-btn" style="margin-top: 0.5rem;">
            ${state.formState.showAdvanced ? '▼ Hide advanced settings' : '▶ Show advanced settings (Probe URL, Logs, Disk paths)'}
          </button>

          <div class="advanced-settings ${state.formState.showAdvanced ? '' : 'collapsed'}" id="advanced-settings-panel">
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label" for="cfg-app-probe">App Probe URL (Optional)</label>
                <input type="text" id="cfg-app-probe" class="form-input" placeholder="http://localhost:9081/sample/" value="${state.formState.appProbeUrl}">
              </div>

              <div class="form-group">
                <label class="form-label" for="cfg-messages-log">messages.log Path (Local)</label>
                <input type="text" id="cfg-messages-log" class="form-input" placeholder="/path/to/servers/serverName/logs/messages.log" value="${state.formState.messagesLog}">
              </div>

              <div class="form-group" style="grid-column: 1 / -1;">
                <label class="form-label" for="cfg-disk-paths">Disk Storage Paths (Comma separated)</label>
                <input type="text" id="cfg-disk-paths" class="form-input" placeholder="/path/to/server, /tmp" value="${state.formState.diskPaths}">
              </div>
            </div>
          </div>

          ${renderServerXmlHelp()}

          ${state.testFeedback ? `
            <div style="margin-top: 1rem;">
              <span class="test-feedback ${state.testFeedback.status}">
                ${state.testFeedback.message}
              </span>
            </div>
          ` : ''}
        </div>

        <div class="modal-footer" style="justify-content: flex-end; gap: var(--cds-spacing-03);">
          <button type="button" class="btn btn-ghost" id="config-modal-cancel-btn">Close</button>
          <button type="button" class="btn btn-secondary" id="btn-test-connection" ${state.isTesting ? 'disabled' : ''}>
            ${state.isTesting ? 'Testing...' : 'Test Connection'}
          </button>
          <button type="button" class="btn btn-primary" id="btn-apply-connection" ${state.isConnecting ? 'disabled' : ''}>
            ${state.isConnecting ? 'Connecting...' : 'Connect & Monitor'}
          </button>
        </div>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------------------------
// Home page: one tile per monitored Liberty server, colour-coded by its overall status, plus an
// "Add server" tile. Clicking a server opens the detail dashboard below, scoped to that server.
// ---------------------------------------------------------------------------------------------
const SERVER_ICON = `<svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1"/><path d="M26,10H6A2.0021,2.0021,0,0,1,4,8V4A2.0021,2.0021,0,0,1,6,2H26a2.0021,2.0021,0,0,1,2,2V8A2.0021,2.0021,0,0,1,26,10ZM6,4V8H26V4Z"/><circle cx="9" cy="16" r="1"/><path d="M26,20H6a2.0021,2.0021,0,0,1-2-2V14a2.0021,2.0021,0,0,1,2-2H26a2.0021,2.0021,0,0,1,2,2v4A2.0021,2.0021,0,0,1,26,20ZM6,14v4H26V14Z"/><circle cx="9" cy="26" r="1"/><path d="M26,30H6a2.0021,2.0021,0,0,1-2-2V24a2.0021,2.0021,0,0,1,2-2H26a2.0021,2.0021,0,0,1,2,2v4A2.0021,2.0021,0,0,1,26,30ZM6,24v4H26V24Z"/></svg>`;
const ADD_ICON = `<svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><polygon points="17,15 17,8 15,8 15,15 8,15 8,17 15,17 15,24 17,24 17,17 24,17 24,15"/></svg>`;
const TRASH_ICON = `<svg width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><rect x="12" y="12" width="2" height="12"/><rect x="18" y="12" width="2" height="12"/><path d="M4,6V8H6V28a2,2,0,0,0,2,2H24a2,2,0,0,0,2-2V8h2V6ZM8,28V8H24V28Z"/><rect x="12" y="2" width="8" height="2"/></svg>`;
const ARROW_LEFT_ICON = `<svg width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><polygon points="14 26 15.41 24.59 7.83 17 28 17 28 15 7.83 15 15.41 7.41 14 6 4 16 14 26"/></svg>`;

/** Tile wording. A server that has not been read yet is "Checking", not healthy and not failed. */
function serverStatusLabel(sv) {
  if (sv.status === 'UNKNOWN') return 'Checking…';
  if (!sv.reachable) return 'Unreachable';
  return STATUS_LABELS[sv.status] || sv.status;
}

function serverTileDetail(sv) {
  if (sv.status === 'UNKNOWN') return 'Waiting for the first reading';
  if (!sv.reachable) return sv.error || 'No response from the server';
  const parts = [];
  if (sv.critCount) parts.push(`${sv.critCount} critical`);
  if (sv.warnCount) parts.push(`${sv.warnCount} warning${sv.warnCount === 1 ? '' : 's'}`);
  if (!parts.length) parts.push('All measured signals healthy');
  return parts.join(' · ');
}

function renderServerTile(sv) {
  const st = sv.status || 'UNKNOWN';
  const label = serverStatusLabel(sv);
  const info = sv.info || {};
  const time = sv.timestamp ? new Date(sv.timestamp).toLocaleTimeString() : '';
  return `
    <div class="cds--tile cds--tile--clickable server-card status-${st}">
      <span class="tile-chevron" aria-hidden="true">${CHEVRON_RIGHT}</span>
      <div class="server-card__header">
        <div class="server-card__icon status-${st}">${SERVER_ICON}</div>
        <div class="server-card__title-wrap">
          <h3 class="category-card__title cds--heading-compact-02">
            <a href="#" class="tile-link" data-server-id="${escapeAttr(sv.id)}" aria-label="${escapeAttr(sv.name)}, ${escapeAttr(label)}. Open server details">${escapeHtml(sv.name)}</a>
          </h3>
          <span class="server-card__url cds--code-01">${escapeHtml(sv.baseUrl)}</span>
        </div>
      </div>
      <div class="server-card__body">
        <span class="status-indicator status-${st}">${statusIconSvg(st, 16)}<span>${escapeHtml(label)}</span></span>
        <div class="cds--helper-text-01 server-card__detail">${escapeHtml(serverTileDetail(sv))}</div>
        ${info.jvm ? `<div class="cds--helper-text-01 server-card__detail">${escapeHtml(info.jvm)}</div>` : ''}
        ${time ? `<div class="cds--helper-text-01 server-card__detail">Last reading ${escapeHtml(time)}</div>` : ''}
      </div>
      <button type="button" class="server-card__remove" data-remove-server="${escapeAttr(sv.id)}" data-remove-name="${escapeAttr(sv.name)}" aria-label="Remove ${escapeAttr(sv.name)} from the monitor" title="Remove server">${TRASH_ICON}</button>
    </div>`;
}

function renderAddServerModal() {
  const f = state.addForm;
  const busy = state.isAddingServer || state.isTestingAdd;
  return `
    <div class="modal-backdrop" id="add-modal-backdrop">
      <div class="modal-container" role="dialog" aria-modal="true" aria-labelledby="add-modal-title" style="max-width: 760px;">
        <div class="modal-header">
          <div class="modal-title-group">
            <span class="cds--label" style="text-transform:uppercase;">Liberty Connection</span>
            <h2 id="add-modal-title" class="cds--productive-heading-04" style="display:flex; align-items:center; gap:0.5rem;">
              ${SERVER_ICON.replace('width="32" height="32"', 'width="22" height="22"')}
              Add Server
            </h2>
            <div style="font-size: 0.8125rem; color: var(--cds-text-secondary); margin-top: 0.25rem;">
              Credentials are kept in memory only: after a restart, added servers must be added again.
            </div>
          </div>
          <button type="button" class="modal-close-btn" id="add-modal-close-btn" title="Close (ESC)" aria-label="Close">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-grid">
            <div class="form-group" style="grid-column: 1 / -1;">
              <label class="form-label" for="add-name">Display name (optional)</label>
              <input type="text" id="add-name" class="form-input" placeholder="Payments - production" value="${escapeAttr(f.name)}" autocomplete="off">
            </div>
            <div class="form-group">
              <label class="form-label" for="add-url">Liberty Base URL (HTTPS or HTTP)</label>
              <input type="text" id="add-url" class="form-input" placeholder="https://localhost:9444" value="${escapeAttr(f.baseUrl)}" autocomplete="off">
            </div>
            <div class="form-group">
              <label class="form-label" for="add-user">Username</label>
              <input type="text" id="add-user" class="form-input" placeholder="monitor" value="${escapeAttr(f.user)}" autocomplete="off">
            </div>
            <div class="form-group">
              <label class="form-label" for="add-password">Password</label>
              <input type="password" id="add-password" class="form-input" placeholder="Enter password" value="${escapeAttr(f.password)}" autocomplete="new-password">
            </div>
            <div class="form-group" style="display:flex; align-items:flex-end;">
              <label class="form-checkbox-label" style="margin-bottom: 0.5rem;">
                <input type="checkbox" id="add-tls" class="form-checkbox" ${f.insecureTls ? 'checked' : ''}>
                <span>Accept self-signed SSL (Insecure TLS)</span>
              </label>
            </div>
          </div>

          <button type="button" class="advanced-toggle" id="add-adv-toggle" style="margin-top: 0.5rem;">
            ${state.addAdvanced ? '▼ Hide advanced settings' : '▶ Show advanced settings (Probe URL, Logs, Disk paths)'}
          </button>
          <div class="advanced-settings ${state.addAdvanced ? '' : 'collapsed'}">
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label" for="add-probe">App Probe URL (Optional)</label>
                <input type="text" id="add-probe" class="form-input" placeholder="http://localhost:9081/sample/" value="${escapeAttr(f.appProbeUrl)}">
              </div>
              <div class="form-group">
                <label class="form-label" for="add-log">messages.log Path (Local)</label>
                <input type="text" id="add-log" class="form-input" placeholder="/path/to/servers/serverName/logs/messages.log" value="${escapeAttr(f.messagesLog)}">
              </div>
              <div class="form-group" style="grid-column: 1 / -1;">
                <label class="form-label" for="add-disk">Disk Storage Paths (Comma separated)</label>
                <input type="text" id="add-disk" class="form-input" placeholder="/path/to/server, /tmp" value="${escapeAttr(f.diskPaths)}">
              </div>
            </div>
          </div>

          ${renderServerXmlHelp()}

          ${state.addFeedback ? `
            <div style="margin-top: 1rem;">
              <span class="test-feedback ${state.addFeedback.status}" role="status">${escapeHtml(state.addFeedback.message)}</span>
            </div>` : ''}
        </div>
        <div class="modal-footer" style="justify-content: flex-end; gap: var(--cds-spacing-03);">
          <button type="button" class="btn btn-ghost" id="add-cancel-btn">Close</button>
          <button type="button" class="btn btn-secondary" id="btn-add-test" ${busy ? 'disabled' : ''}>${state.isTestingAdd ? 'Testing...' : 'Test Connection'}</button>
          <button type="button" class="btn btn-primary" id="btn-add-submit" ${busy ? 'disabled' : ''}>${state.isAddingServer ? 'Connecting...' : 'Connect & Monitor'}</button>
        </div>
      </div>
    </div>`;
}

// ---------------------------------------------------------------------------------------------
// Components page: a static diagram of the components, runtimes and scripts of this application.
// Reached from the "Application" section of the home page, which is separate from the server tiles.
// ---------------------------------------------------------------------------------------------
const ARCHITECTURE_ICON = `<svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M12,4H4A2,2,0,0,0,2,6v6a2,2,0,0,0,2,2h8a2,2,0,0,0,2-2V6A2,2,0,0,0,12,4ZM4,12V6h8v6Z"/><path d="M28,4H20a2,2,0,0,0-2,2v6a2,2,0,0,0,2,2h8a2,2,0,0,0,2-2V6A2,2,0,0,0,28,4ZM20,12V6h8v6Z"/><path d="M20,18H12a2,2,0,0,0-2,2v6a2,2,0,0,0,2,2h8a2,2,0,0,0,2-2V20A2,2,0,0,0,20,18ZM12,26V20h8v6Z"/><rect x="7" y="14" width="2" height="6"/><rect x="23" y="14" width="2" height="6"/><rect x="9" y="19" width="3" height="2"/><rect x="20" y="19" width="3" height="2"/></svg>`;

const README_ICON = `<svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M28,10H22V4H6A2,2,0,0,0,4,6V26a2,2,0,0,0,2,2H26a2,2,0,0,0,2-2V10ZM6,6H20v6h6V26H6Z"/><rect x="9" y="14" width="10" height="2"/><rect x="9" y="18" width="14" height="2"/><rect x="9" y="22" width="14" height="2"/></svg>`;

function renderReadmeTile() {
  return `
    <div class="cds--tile cds--tile--clickable server-card arch-card">
      <span class="tile-chevron" aria-hidden="true">${CHEVRON_RIGHT}</span>
      <div class="server-card__header">
        <div class="server-card__icon arch-card__icon">${README_ICON}</div>
        <div class="server-card__title-wrap">
          <h3 class="category-card__title cds--heading-compact-02">
            <a href="#" class="tile-link" data-open-view="readme" aria-label="README. Open the project documentation">README</a>
          </h3>
          <span class="server-card__url cds--code-01">Project docs · apps · URLs</span>
        </div>
      </div>
      <div class="server-card__body">
        <div class="cds--helper-text-01 server-card__detail">Deployed applications, endpoints, run commands and feature highlights</div>
      </div>
    </div>`;
}

function renderArchitectureTile() {
  return `
    <div class="cds--tile cds--tile--clickable server-card arch-card">
      <span class="tile-chevron" aria-hidden="true">${CHEVRON_RIGHT}</span>
      <div class="server-card__header">
        <div class="server-card__icon arch-card__icon">${ARCHITECTURE_ICON}</div>
        <div class="server-card__title-wrap">
          <h3 class="category-card__title cds--heading-compact-02">
            <a href="#" class="tile-link" data-open-view="architecture" aria-label="Components. Open the application architecture diagram">Components</a>
          </h3>
          <span class="server-card__url cds--code-01">Runtimes · scripts · diagram</span>
        </div>
      </div>
      <div class="server-card__body">
        <div class="cds--helper-text-01 server-card__detail">How the browser, the Quarkus monitor, Liberty and the helper scripts fit together</div>
      </div>
    </div>`;
}

function archGroup(cls, x, y, w, h, title) {
  return `<g class="arch-g ${cls}"><rect class="arch-group" x="${x}" y="${y}" width="${w}" height="${h}"/><text class="arch-group-title" x="${x + 16}" y="${y + 26}">${escapeHtml(title)}</text></g>`;
}

function archNode(cls, x, y, w, h, title, subs) {
  const lines = (Array.isArray(subs) ? subs : [subs]).filter(Boolean);
  return `<g class="arch-g ${cls}"><rect class="arch-node" x="${x}" y="${y}" width="${w}" height="${h}"/>`
    + `<text class="arch-node-title" x="${x + 12}" y="${y + 21}">${escapeHtml(title)}</text>`
    + lines.map((l, i) => `<text class="arch-node-sub" x="${x + 12}" y="${y + 38 + i * 14}">${escapeHtml(l)}</text>`).join('')
    + `</g>`;
}

function archEdge(d, dashed = false) {
  return `<path class="arch-edge${dashed ? ' arch-edge--dashed' : ''}" d="${d}" marker-end="url(#arch-arrow)"/>`;
}

function archLabel(x, y, text, anchor = 'middle') {
  return `<text class="arch-edge-label" x="${x}" y="${y}" text-anchor="${anchor}">${escapeHtml(text)}</text>`;
}

function renderArchitectureDiagram() {
  const parts = [];

  // Groups (runtimes)
  parts.push(archGroup('arch-g--client', 20, 90, 230, 330, 'CLIENT · Web browser'));
  parts.push(archGroup('arch-g--monitor', 330, 90, 420, 550, 'MONITOR · Quarkus 3.40 · Java 21 · :8080'));
  parts.push(archGroup('arch-g--runtime', 860, 90, 400, 335, 'RUNTIME · WebSphere / Open Liberty'));
  parts.push(`<g class="arch-g arch-g--runtime"><rect class="arch-subgroup" x="880" y="130" width="360" height="190"/><text class="arch-subgroup-title" x="892" y="150">HTTPS :9444 · management &amp; health</text>`
    + `<rect class="arch-subgroup" x="880" y="332" width="360" height="84"/><text class="arch-subgroup-title" x="892" y="350">HTTP :9081 · applications</text></g>`);
  parts.push(archGroup('arch-g--host', 860, 500, 400, 140, 'HOST · Local filesystem'));
  parts.push(archGroup('arch-g--scripts', 20, 690, 1240, 130, 'SCRIPTS · scripts/'));

  // Client nodes
  parts.push(archNode('arch-g--client', 40, 130, 190, 64, 'Carbon dashboard', ['HTML · JS · CSS']));
  parts.push(archNode('arch-g--client', 40, 212, 190, 56, 'Home view', ['Server tiles · Add server']));
  parts.push(archNode('arch-g--client', 40, 282, 190, 56, 'Server view', ['Signals · charts · logs']));
  parts.push(archNode('arch-g--client', 40, 352, 190, 56, 'Architecture view', ['This diagram']));

  // Monitor nodes
  const mx = 350, mw = 380;
  parts.push(archNode('arch-g--monitor', mx, 140, mw, 52, 'Static web UI', 'META-INF/resources: HTML, CSS, JS · GET /'));
  parts.push(archNode('arch-g--monitor', mx, 212, mw, 52, 'MonitorResource', 'REST API · /api/servers, /server, /history, /logs, /config'));
  parts.push(archNode('arch-g--monitor', mx, 284, mw, 52, 'MonitorService', 'Server registry · samples every 5 s in parallel · max 25'));
  parts.push(archNode('arch-g--monitor', mx, 356, mw, 52, 'ServerMonitor', 'One per server · keeps the last 60 snapshots'));
  parts.push(archNode('arch-g--monitor', mx, 428, mw, 52, 'HealthCollector · Thresholds', 'Turns JMX and health data into signals: OK / WARN / CRIT'));
  parts.push(archNode('arch-g--monitor', mx, 500, mw, 48, 'LibertyRestClient', 'HTTPS client · Basic Auth · read-only GETs'));
  parts.push(archNode('arch-g--monitor', mx, 568, mw, 48, 'HostChecks · ServerFiles', 'Disk space · messages.log · server.xml (secrets masked)'));

  // Liberty nodes
  parts.push(archNode('arch-g--runtime', 895, 162, 330, 44, 'JMX REST connector', 'restConnector-2.0 · /IBMJMXConnectorREST'));
  parts.push(archNode('arch-g--runtime', 895, 212, 330, 44, 'MicroProfile Health', '/health/started · /live · /ready'));
  parts.push(archNode('arch-g--runtime', 895, 262, 330, 44, 'Monitoring MBeans', 'monitor-1.0 · requestTiming-1.0 (via JMX)'));
  parts.push(archNode('arch-g--runtime', 892, 358, 165, 48, 'sample-app.war', '/sample/ · probe target'));
  parts.push(archNode('arch-g--runtime', 1068, 358, 165, 48, 'load-generator.war', '/load/ · CPU + heap'));

  // Host nodes
  parts.push(archNode('arch-g--host', 880, 554, 170, 64, 'messages.log', ['Startup time (CWWKF0011I)']));
  parts.push(archNode('arch-g--host', 1070, 554, 170, 64, 'server.xml · disk', ['Config view · free space %']));

  // Script nodes
  const sy = 726, sw = 225, sh = 76;
  parts.push(archNode('arch-g--scripts', 40, sy, sw, sh, 'start-liberty.sh', ['Builds and deploys the two WARs,', 'starts Liberty on :9444 / :9081']));
  parts.push(archNode('arch-g--scripts', 280, sy, sw, sh, 'run-demo.sh', ['Builds the jar, sets LIBERTY_* env,', 'runs Quarkus on :8080 (or dev mode)']));
  parts.push(archNode('arch-g--scripts', 520, sy, sw, sh, 'stop-demo.sh', ['Stops the monitor and the', 'local Liberty server']));
  parts.push(archNode('arch-g--scripts', 760, sy, sw, sh, 'probe-liberty.sh', ['Read-only check that a server', 'exposes what the monitor reads']));
  parts.push(archNode('arch-g--scripts', 1000, sy, sw, sh, 'common.sh', ['Shared helpers: JDK 21, Liberty', 'home, saved credentials']));

  // Edges: browser <-> monitor
  parts.push(archEdge('M250,166 H350'));
  parts.push(archLabel(300, 158, 'GET /'));
  parts.push(archEdge('M250,238 H350'));
  parts.push(archLabel(290, 230, 'poll /api/*'));
  parts.push(archLabel(290, 252, 'every 5 s'));

  // Edges inside the monitor
  [[192, 212], [264, 284], [336, 356], [408, 428], [480, 500]].forEach(([a, b]) => parts.push(archEdge(`M540,${a} V${b}`)));
  parts.push(archEdge('M350,454 H338 V592 H350'));

  // Monitor -> Liberty (HTTPS) and monitor -> host filesystem
  parts.push(archEdge('M730,524 H805 V225 H880'));
  parts.push(archLabel(805, 548, 'HTTPS 9444'));
  parts.push(archLabel(805, 562, 'Basic Auth'));
  parts.push(archEdge('M730,592 H880', true));
  parts.push(archLabel(805, 584, 'local FS'));

  // Scripts -> runtimes
  parts.push(archEdge('M250,726 V668 H1282 V255 H1262', true));
  parts.push(archLabel(700, 660, 'starts Liberty · deploys apps'));
  parts.push(archEdge('M392,726 V642', true));
  parts.push(archLabel(402, 684, 'builds and runs', 'start'));

  return `
    <svg class="arch-svg" viewBox="0 70 1300 770" role="img" aria-labelledby="arch-title arch-desc" xmlns="http://www.w3.org/2000/svg">
      <title id="arch-title">Liberty Monitor components</title>
      <desc id="arch-desc">The browser dashboard talks to a Quarkus monitor on port 8080. The monitor reads a WebSphere or Open Liberty server over HTTPS on port 9444 and the local filesystem for logs and disk space. Shell scripts start and stop both runtimes.</desc>
      <defs>
        <marker id="arch-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#161616"/>
        </marker>
      </defs>
      ${parts.join('\n      ')}
    </svg>`;
}

function renderArchitecture(root) {
  root.innerHTML = `
    <div class="welcome-hero">
      <div class="welcome-hero__header" style="margin-bottom:0; padding-bottom:0; border-bottom:none;">
        <div class="welcome-hero__title-group">
          <button type="button" class="btn btn-ghost category-back-btn" id="btn-back-home">${ARROW_LEFT_ICON}<span>Home</span></button>
          <div>
            <span class="cds--label" style="text-transform: uppercase; color: var(--cds-text-secondary);">Application</span>
            <h2 class="cds--productive-heading-04">Components</h2>
          </div>
        </div>
        <div class="cds--helper-text-01">Runtimes, scripts and connections</div>
      </div>
    </div>
    <div class="arch-panel">
      <div class="arch-scroll">${renderArchitectureDiagram()}</div>
      <ul class="arch-legend" aria-label="Legend">
        <li><span class="arch-legend__line"></span>Network call (HTTP / HTTPS)</li>
        <li><span class="arch-legend__line arch-legend__line--dashed"></span>Filesystem access or script action</li>
      </ul>
    </div>`;
  bindEvents();
}

// ── README view ──────────────────────────────────────────────────────────────

/** Minimal Markdown → safe HTML renderer (no external libs). */
function mdToHtml(md) {
  const lines = md.split('\n');
  const out = [];
  let inCode = false, codeLang = '', codeLines = [];
  let inTable = false, tableLines = [];
  let inUl = false, inOl = false;

  const flushList = () => {
    if (inUl) { out.push('</ul>'); inUl = false; }
    if (inOl) { out.push('</ol>'); inOl = false; }
  };
  const flushTable = () => {
    if (!inTable) return;
    inTable = false;
    // first row = header, second row = separator, rest = body
    const rows = tableLines.filter(r => !/^\s*\|?[\s\-:]+\|/.test(r) || r.replace(/[\s\-:|]/g, '').length === 0);
    const isHrRow = r => /^\s*\|?[\s\-:]+\|/.test(r) && r.replace(/[\s\-:|]/g, '').length === 0;
    const dataRows = tableLines.filter(r => !isHrRow(r));
    if (dataRows.length === 0) { tableLines = []; return; }
    const parseCells = r => r.replace(/^\||\|$/g, '').split('|').map(c => inlineMarkdown(c.trim()));
    out.push('<div class="readme-table-wrap"><table class="readme-table">');
    out.push('<thead><tr>' + parseCells(dataRows[0]).map(c => `<th>${c}</th>`).join('') + '</tr></thead>');
    if (dataRows.length > 1) {
      out.push('<tbody>');
      dataRows.slice(1).forEach(r => { out.push('<tr>' + parseCells(r).map(c => `<td>${c}</td>`).join('') + '</tr>'); });
      out.push('</tbody>');
    }
    out.push('</table></div>');
    tableLines = [];
  };

  const inlineMarkdown = s => {
    return s
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    // fenced code block
    if (/^```/.test(raw)) {
      if (!inCode) {
          flushList(); flushTable();
          inCode = true; codeLang = raw.slice(3).trim(); codeLines = [];
        } else {
          if (codeLang === 'mermaid') {
            out.push(`<div class="readme-mermaid"><div class="mermaid">${codeLines.join('\n')}</div></div>`);
          } else {
            const escaped = codeLines.map(l => l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')).join('\n');
            out.push(`<pre class="readme-code${codeLang ? ' readme-code--' + codeLang : ''}"><code>${escaped}</code></pre>`);
          }
          inCode = false; codeLines = [];
        }
      continue;
    }
    if (inCode) {
      // strip the opening ``` line language tag already consumed
      codeLines.push(raw); continue;
    }

    // table row
    if (/^\s*\|/.test(raw)) {
      flushList();
      inTable = true; tableLines.push(raw); continue;
    }
    if (inTable) flushTable();

    // blank line
    if (/^\s*$/.test(raw)) { flushList(); out.push('<br>'); continue; }

    // headings
    const hm = raw.match(/^(#{1,4})\s+(.*)/);
    if (hm) {
      flushList();
      const level = Math.min(hm[1].length + 1, 5); // h2–h5 (h1 is page title)
      const cls = level === 2 ? 'cds--productive-heading-03' : level === 3 ? 'cds--heading-compact-02' : 'cds--body-02';
      out.push(`<h${level} class="readme-heading readme-h${level} ${cls}">${inlineMarkdown(hm[2])}</h${level}>`);
      continue;
    }

    // hr
    if (/^---+$/.test(raw.trim())) { flushList(); out.push('<hr class="readme-hr">'); continue; }

    // unordered list
    const ulm = raw.match(/^(\s*)[-*+]\s+(.*)/);
    if (ulm) {
      if (!inUl) { if (inOl) { out.push('</ol>'); inOl = false; } out.push('<ul class="readme-ul">'); inUl = true; }
      out.push(`<li class="cds--body-01">${inlineMarkdown(ulm[2])}</li>`);
      continue;
    }

    // ordered list
    const olm = raw.match(/^\s*\d+\.\s+(.*)/);
    if (olm) {
      if (!inOl) { if (inUl) { out.push('</ul>'); inUl = false; } out.push('<ol class="readme-ol">'); inOl = true; }
      out.push(`<li class="cds--body-01">${inlineMarkdown(olm[1])}</li>`);
      continue;
    }

    flushList();
    out.push(`<p class="cds--body-01 readme-p">${inlineMarkdown(raw)}</p>`);
  }
  if (inCode && codeLines.length) {
    out.push(`<pre class="readme-code"><code>${codeLines.join('\n')}</code></pre>`);
  }
  flushList(); flushTable();
  return out.join('\n');
}

/**
 * Split raw markdown into sections at every ## heading.
 * Returns [{title, lines[]}] where the first entry (index 0) is the doc intro
 * (everything before the first ## heading, titled after the # h1 or "Overview").
 */
function splitReadmeSections(md) {
  const lines = md.split('\n');
  const sections = [];
  let current = { title: null, lines: [] };

  for (const line of lines) {
    const h1 = line.match(/^#\s+(.*)/);
    const h2 = line.match(/^##\s+(.*)/);
    if (h1 && current.title === null) {
      current.title = h1[1].trim();
      continue; // skip the h1 — it becomes the page title label
    }
    if (h2) {
      sections.push(current);
      current = { title: h2[1].trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  sections.push(current);

  // Filter out sections with no real content (just whitespace/---/)
  return sections.filter(s => s.lines.join('').replace(/[\s\-]/g, '').length > 0 || s === sections[0]);
}

/** Strip emoji from a section title for use as a short chip label */
function shortTitle(t) {
  if (!t) return 'Overview';
  return t.replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/^[\s:·\-]+|[\s:·\-]+$/g, '').trim() || t.trim();
}

async function openReadme() {
  resetServerState();
  state.view = 'readme';
  state.selectedServerId = null;
  render();
  if (!state.readmeContent) {
    try {
      const res = await fetch('/api/readme');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.readmeContent = await res.text();
    } catch (e) {
      state.readmeContent = `# Error\nCould not load README.md: ${e.message}`;
    }
    if (state.view === 'readme') render();
  }
}

function renderReadme(root) {
  const content = state.readmeContent;

  if (content == null) {
    root.innerHTML = `
      <div class="welcome-hero">
        <div class="welcome-hero__header" style="margin-bottom:0;padding-bottom:0;border-bottom:none;">
          <div class="welcome-hero__title-group">
            <button type="button" class="btn btn-ghost category-back-btn" id="btn-back-home">${ARROW_LEFT_ICON}<span>Home</span></button>
            <div><span class="cds--label" style="text-transform:uppercase;color:var(--cds-text-secondary);">Application</span>
            <h2 class="cds--productive-heading-04">README</h2></div>
          </div>
        </div>
      </div>
      <div class="readme-skeleton">
        <div class="skeleton-tile" style="height:2rem;width:30%;margin-bottom:var(--cds-spacing-05)"></div>
        <div class="readme-section-grid">
          ${[1,2,3,4].map(() => '<div class="skeleton-tile" style="height:14rem"></div>').join('')}
        </div>
      </div>`;
    bindEvents();
    return;
  }

  const sections = splitReadmeSections(content);
  const idx = Math.min(state.readmeSection, sections.length - 1);
  const sec = sections[idx];

  // Chip nav
  const chips = sections.map((s, i) => {
    const lbl = shortTitle(s.title);
    const active = i === idx;
    return `<button type="button" class="readme-chip${active ? ' readme-chip--active' : ''}" data-readme-sec="${i}" aria-pressed="${active}">${escapeHtml(lbl)}</button>`;
  }).join('');

  // Prev / next
  const prevBtn = idx > 0
    ? `<button type="button" class="btn btn-ghost readme-nav-btn" data-readme-sec="${idx - 1}">${ARROW_LEFT_ICON}<span>${escapeHtml(shortTitle(sections[idx - 1].title))}</span></button>`
    : '';
  const nextBtn = idx < sections.length - 1
    ? `<button type="button" class="btn btn-ghost readme-nav-btn readme-nav-btn--next" data-readme-sec="${idx + 1}"><span>${escapeHtml(shortTitle(sections[idx + 1].title))}</span>${CHEVRON_RIGHT}</button>`
    : '';

  // Render section body — the section lines become a mini markdown doc
  const sectionMd = sec.lines.join('\n');
  const bodyHtml = mdToHtml(sectionMd);

  root.innerHTML = `
    <div class="welcome-hero">
      <div class="welcome-hero__header" style="margin-bottom:0;padding-bottom:0;border-bottom:none;">
        <div class="welcome-hero__title-group">
          <button type="button" class="btn btn-ghost category-back-btn" id="btn-back-home">${ARROW_LEFT_ICON}<span>Home</span></button>
          <div>
            <span class="cds--label" style="text-transform:uppercase;color:var(--cds-text-secondary);">Application · README</span>
            <h2 class="cds--productive-heading-04">${escapeHtml(sec.title || 'Overview')}</h2>
          </div>
        </div>
        <div class="cds--helper-text-01">${sections.length} sections · README.md</div>
      </div>
    </div>

    <div class="readme-nav-bar" role="tablist" aria-label="README sections">
      ${chips}
    </div>

    <div class="readme-section-panel">
      <div class="readme-body">${bodyHtml}</div>
    </div>

    <div class="readme-pager">
      <div class="readme-pager__prev">${prevBtn}</div>
      <span class="cds--helper-text-01 readme-pager__counter">${idx + 1} / ${sections.length}</span>
      <div class="readme-pager__next">${nextBtn}</div>
    </div>`;

  bindEvents();

  // Mermaid diagrams
  if (window.__mermaid) {
    window.__mermaid.run({ nodes: root.querySelectorAll('.mermaid') })
      .catch(() => {})
      .then(() => bindDiagramZoom(root));
  }
}

// Click a README diagram to open it in a full-screen, zoomable viewer.
function bindDiagramZoom(root) {
  root.querySelectorAll('.readme-mermaid').forEach(wrap => {
    const svg = wrap.querySelector('svg');
    if (!svg || wrap.dataset.zoomBound) return;
    wrap.dataset.zoomBound = '1';
    wrap.classList.add('readme-mermaid--zoomable');
    wrap.setAttribute('role', 'button');
    wrap.setAttribute('tabindex', '0');
    wrap.setAttribute('aria-label', 'Enlarge diagram');
    wrap.title = 'Click to enlarge';
    const open = () => openDiagramViewer(svg);
    wrap.addEventListener('click', open);
    wrap.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
  });
}

function openDiagramViewer(svg) {
  const clone = svg.cloneNode(true);
  clone.removeAttribute('style');
  clone.removeAttribute('width');
  clone.removeAttribute('height');
  const vb = (svg.getAttribute('viewBox') || '').split(/\s+/).map(Number);
  const baseW = vb[2] || svg.getBoundingClientRect().width;
  const baseH = vb[3] || svg.getBoundingClientRect().height;

  const overlay = document.createElement('div');
  overlay.className = 'diagram-viewer';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Diagram viewer');
  overlay.innerHTML = `
    <div class="diagram-viewer__toolbar">
      <button type="button" data-act="out" aria-label="Zoom out">&minus;</button>
      <span class="diagram-viewer__level">100%</span>
      <button type="button" data-act="in" aria-label="Zoom in">+</button>
      <button type="button" data-act="fit">Fit</button>
      <button type="button" data-act="close" aria-label="Close">Close &times;</button>
    </div>
    <div class="diagram-viewer__canvas"></div>`;
  const canvas = overlay.querySelector('.diagram-viewer__canvas');
  const level = overlay.querySelector('.diagram-viewer__level');
  canvas.appendChild(clone);

  let zoom = 1;
  const fitZoom = () => {
    const w = canvas.clientWidth - 48, h = canvas.clientHeight - 48;
    return Math.max(0.1, Math.min(w / baseW, h / baseH));
  };
  const apply = z => {
    zoom = Math.min(8, Math.max(0.1, z));
    clone.style.width = (baseW * zoom) + 'px';
    clone.style.height = (baseH * zoom) + 'px';
    level.textContent = Math.round(zoom * 100) + '%';
  };
  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
    document.body.style.overflow = '';
  };
  const onKey = e => { if (e.key === 'Escape') close(); };

  overlay.addEventListener('click', e => {
    const act = e.target.dataset && e.target.dataset.act;
    if (act === 'in') apply(zoom * 1.25);
    else if (act === 'out') apply(zoom / 1.25);
    else if (act === 'fit') apply(fitZoom());
    else if (act === 'close' || e.target === canvas) close();
  });
  canvas.addEventListener('wheel', e => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    apply(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  }, { passive: false });
  document.addEventListener('keydown', onKey);
  document.body.style.overflow = 'hidden';
  document.body.appendChild(overlay);
  apply(fitZoom());
  overlay.querySelector('[data-act="close"]').focus();
}

function openArchitecture() {
  resetServerState();
  state.view = 'architecture';
  state.selectedServerId = null;
  render();
}

function renderHome(root) {
  const servers = state.servers;
  const counts = { OK: 0, WARN: 0, CRIT: 0, UNKNOWN: 0 };
  (servers || []).forEach(sv => { counts[sv.status] = (counts[sv.status] || 0) + 1; });
  const pollOk = !state.error;

  let html = `
    <div class="welcome-hero">
      <div class="welcome-hero__header" style="margin-bottom:0; padding-bottom:0; border-bottom:none;">
        <div class="welcome-hero__title-group">
          <div>
            <span class="cds--label" style="text-transform: uppercase; color: var(--cds-text-secondary);">Home</span>
            <h2 class="cds--productive-heading-04">Liberty Servers</h2>
          </div>
          <span class="live-badge${pollOk ? '' : ' live-badge--error'}" title="${pollOk ? 'Refreshes every 5 seconds' : escapeAttr(state.error)}">
            <span class="live-pulse-dot"></span>${pollOk ? 'Live · polling every 5 s' : 'Polling failed · retrying'}
          </span>
        </div>
        ${servers ? `<div class="cds--helper-text-01" id="home-summary">${servers.length} server${servers.length === 1 ? '' : 's'}${counts.CRIT ? ` · ${counts.CRIT} critical` : ''}${counts.WARN ? ` · ${counts.WARN} warning` : ''}</div>` : ''}
      </div>
    </div>`;

  if (state.error && !servers) {
    html += `
      <div class="banner error">
        <div class="banner__title">Cannot reach the backend</div>
        <div class="banner__subtitle">${escapeHtml(state.error)}</div>
      </div>`;
  } else if (!servers) {
    html += `<div class="category-grid"><div class="skeleton-tile"></div><div class="skeleton-tile"></div></div>`;
  } else {
    html += `
      <div class="category-grid" id="server-grid">
        ${servers.map(renderServerTile).join('')}
        <button type="button" class="cds--tile cds--tile--clickable server-card server-card--add" id="btn-add-server">
          <span class="server-card__add-icon">${ADD_ICON}</span>
          <span class="cds--heading-compact-02">Add server</span>
          <span class="cds--helper-text-01">Monitor another Liberty server</span>
        </button>
      </div>`;
  }

  // Separate section, below the servers: documentation of the application itself.
  html += `
    <section class="home-section" aria-labelledby="home-app-title">
      <div class="home-section__header">
        <span class="cds--label home-section__label">Application</span>
        <h2 id="home-app-title" class="cds--productive-heading-03">About Liberty Monitor</h2>
      </div>
      <div class="category-grid" id="app-grid">
        ${renderReadmeTile()}
        ${renderArchitectureTile()}
      </div>
    </section>`;

  if (state.showAddModal) html += renderAddServerModal();
  root.innerHTML = html;
  bindEvents();
}

/** Forget everything that belongs to the server whose details were open (data, filters, logs, form). */
function resetServerState() {
  Object.assign(state, {
    server: null, apps: null, history: [], configData: null, activeCategory: null, selectedSignal: null, openTip: null,
    filterText: '', statusFilter: 'all', showConfigModal: false, testFeedback: null, error: null
  });
  state.formState.password = '';
  state.formState.selectedPreset = 'custom';
  logsViewEl = null;
  Object.assign(logsState, { requested: false, log: null, xml: null, entries: [], logError: null, xmlError: null });
  logsRenderKey.log = '';
  logsRenderKey.xml = '';
}

function openServer(id) {
  resetServerState();
  state.view = 'server';
  state.selectedServerId = id;
  render();
  fetchData();
}

function goHome() {
  resetServerState();
  state.view = 'home';
  state.selectedServerId = null;
  render();
  fetchData();
}

function addServerPayload() {
  const f = state.addForm;
  return {
    name: f.name.trim(),
    baseUrl: f.baseUrl.trim(),
    user: f.user.trim(),
    password: f.password,
    insecureTls: f.insecureTls,
    appProbeUrl: f.appProbeUrl.trim(),
    messagesLog: f.messagesLog.trim(),
    diskPaths: f.diskPaths ? f.diskPaths.split(',').map(s => s.trim()).filter(Boolean) : []
  };
}

function closeAddModal() {
  state.showAddModal = false;
  state.addFeedback = null;
  state.addForm.password = '';
  render();
}

async function handleTestNewServer() {
  state.isTestingAdd = true;
  state.addFeedback = { status: 'info', message: 'Testing connection to Liberty...' };
  render();
  try {
    const res = await fetch('/api/servers/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(addServerPayload())
    });
    const data = await res.json();
    state.addFeedback = res.ok
      ? { status: data.ok ? 'success' : 'error', message: data.message }
      : { status: 'error', message: data.error || `HTTP ${res.status}` };
  } catch (err) {
    state.addFeedback = { status: 'error', message: 'Failed to test connection: ' + err.message };
  } finally {
    state.isTestingAdd = false;
    render();
  }
}

async function handleAddServer() {
  state.isAddingServer = true;
  state.addFeedback = { status: 'info', message: 'Adding server...' };
  render();
  try {
    const res = await fetch('/api/servers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(addServerPayload())
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      state.addFeedback = { status: 'error', message: data.error || `HTTP ${res.status}` };
      return;
    }
    state.showAddModal = false;
    state.addFeedback = null;
    state.addForm = { name: '', baseUrl: 'https://', user: 'monitor', password: '', insecureTls: false, appProbeUrl: '', messagesLog: '', diskPaths: '' };
    state.addAdvanced = false;
    await fetchData();
  } catch (err) {
    state.addFeedback = { status: 'error', message: 'Failed to add server: ' + err.message };
  } finally {
    state.isAddingServer = false;
    render();
  }
}

async function handleRemoveServer(id, name) {
  if (!window.confirm(`Remove "${name}" from the monitor? Its history is discarded.`)) return;
  try {
    const res = await fetch('/api/servers/' + encodeURIComponent(id), { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    state.error = 'Could not remove the server: ' + err.message;
  }
  await fetchData();
}

function bindHomeEvents() {
  document.querySelectorAll('a[data-server-id]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openServer(el.getAttribute('data-server-id'));
    });
  });
  document.querySelectorAll('[data-remove-server]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      handleRemoveServer(el.getAttribute('data-remove-server'), el.getAttribute('data-remove-name'));
    });
  });

  document.querySelectorAll('a[data-open-view="architecture"]').forEach(el => {
    el.addEventListener('click', (e) => { e.preventDefault(); openArchitecture(); });
  });
  document.querySelectorAll('a[data-open-view="readme"]').forEach(el => {
    el.addEventListener('click', (e) => { e.preventDefault(); state.readmeSection = 0; openReadme(); });
  });

  document.querySelectorAll('[data-readme-sec]').forEach(el => {
    el.addEventListener('click', () => {
      state.readmeSection = parseInt(el.getAttribute('data-readme-sec'), 10);
      render();
      const panel = document.querySelector('.readme-section-panel');
      if (panel) panel.scrollTop = 0;
    });
  });

  const addTile = document.getElementById('btn-add-server');
  if (addTile) addTile.addEventListener('click', () => { state.showAddModal = true; state.addFeedback = null; render(); });

  const text = (id, key) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', e => { state.addForm[key] = e.target.value; });
  };
  text('add-name', 'name');
  text('add-url', 'baseUrl');
  text('add-user', 'user');
  text('add-password', 'password');
  text('add-probe', 'appProbeUrl');
  text('add-log', 'messagesLog');
  text('add-disk', 'diskPaths');
  const tls = document.getElementById('add-tls');
  if (tls) tls.addEventListener('change', e => { state.addForm.insecureTls = e.target.checked; });

  const adv = document.getElementById('add-adv-toggle');
  if (adv) adv.addEventListener('click', () => { state.addAdvanced = !state.addAdvanced; render(); });

  const backdrop = document.getElementById('add-modal-backdrop');
  if (backdrop) backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeAddModal(); });
  const closeBtn = document.getElementById('add-modal-close-btn');
  if (closeBtn) closeBtn.addEventListener('click', closeAddModal);
  const cancelBtn = document.getElementById('add-cancel-btn');
  if (cancelBtn) cancelBtn.addEventListener('click', closeAddModal);
  const testBtn = document.getElementById('btn-add-test');
  if (testBtn) testBtn.addEventListener('click', handleTestNewServer);
  const submitBtn = document.getElementById('btn-add-submit');
  if (submitBtn) submitBtn.addEventListener('click', handleAddServer);

  const homeBtn = document.getElementById('btn-back-home');
  if (homeBtn) homeBtn.addEventListener('click', goHome);
}

/** Overview tile figures for the deployed applications (status: UNKNOWN until read, WARN if an app is not STARTED). */
function appsTileSummary() {
  const a = state.apps;
  if (!a) return { status: 'UNKNOWN', count: 'Deployed applications', primary: 'Loading…', sub: 'Reading applications from Liberty' };
  if (!a.available) return { status: 'UNKNOWN', count: 'Deployed applications', primary: 'Not available', sub: escapeHtml(a.reason || 'Could not read the application list') };
  const apps = a.apps || [];
  const notStarted = apps.filter(x => x.state && x.state !== 'STARTED');
  const requests = apps.reduce((n, x) => n + (x.requests || 0), 0);
  return {
    status: notStarted.length ? 'WARN' : 'OK',
    count: `${apps.length} application${apps.length === 1 ? '' : 's'}`,
    primary: apps.length ? `${apps.length - notStarted.length} of ${apps.length} started` : 'None deployed',
    sub: notStarted.length
      ? `Not started: ${escapeHtml(notStarted.map(x => x.name).join(', '))}`
      : `${apps.map(x => escapeHtml(x.name)).join(', ') || 'No applications on this server'}${requests ? ` · ${requests.toLocaleString()} requests` : ''}`
  };
}

/** Table of the applications deployed on the open server (detail view of the Applications tile). */
function renderAppsView() {
  const a = state.apps;
  if (!a) return `<div class="banner"><div class="banner__subtitle">Loading applications…</div></div>`;
  if (!a.available) {
    return `<div class="banner error"><div class="banner__title">Applications not available</div><div class="banner__subtitle">${escapeHtml(a.reason || 'Could not read the application list')}</div></div>`;
  }
  const apps = a.apps || [];
  const rows = apps.map(x => {
    const st = !x.state ? 'UNKNOWN' : (x.state === 'STARTED' ? 'OK' : 'WARN');
    return `
      <tr>
        <td><strong>${escapeHtml(x.name)}</strong></td>
        <td>${renderStatusBadge(st)} <span class="cds--helper-text-01">${escapeHtml(x.state || 'Not reported')}</span></td>
        <td>${x.servlets || '—'}</td>
        <td>${x.requests ? x.requests.toLocaleString() : (x.servlets ? '0' : '—')}</td>
        <td>${x.avgResponseMs === null || x.avgResponseMs === undefined ? '—' : (x.avgResponseMs < 1 ? '< 1 ms' : formatDuration(x.avgResponseMs))}</td>
      </tr>`;
  }).join('');
  return `
    <section class="section">
      <div class="table-container">
        <div class="table-toolbar">
          <div>
            <div class="table-title">Applications on this server</div>
            <div class="table-subtitle">State from the Liberty ApplicationMBean; requests and response time from servlet statistics (monitor-1.0), since each application started.</div>
          </div>
        </div>
        <table class="data-table">
          <thead>
            <tr><th>Application</th><th>State</th><th>Servlets</th><th>Requests</th><th>Avg response</th></tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="5">No applications are deployed on this server.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>`;
}

function render() {
  const root = document.getElementById('app-root');
  if (!root) return;

  // The header gear configures ONE server, so it only makes sense inside a server's detail view.
  const headerGear = document.getElementById('btn-open-config');
  if (headerGear) headerGear.style.display = state.view === 'server' ? '' : 'none';
  if (state.view === 'home') {
    renderHome(root);
    return;
  }
  if (state.view === 'architecture') {
    renderArchitecture(root);
    return;
  }
  if (state.view === 'readme') {
    renderReadme(root);
    return;
  }

  const s = state.server ? state.server.current : null;
  const reachable = s && s.reachable;
  const overallStatus = reachable ? (s.overall || 'OK') : 'CRIT';
  const timestampStr = s && s.timestamp ? new Date(s.timestamp).toLocaleTimeString() : '';
  const connectedServer = (state.server && state.server.connectedServer) || state.formState.baseUrl || 'https://localhost:9444';

  // Update top-right header gear button indicator
  const gearDot = document.getElementById('gear-status-dot');
  if (gearDot) {
    gearDot.className = `gear-status-dot status-${overallStatus}`;
  }
  const gearBtn = document.getElementById('btn-open-config');
  if (gearBtn) {
    gearBtn.title = `Liberty Connection: ${connectedServer} (${reachable ? 'Connected' : 'Offline'}) - Click to configure`;
  }

  const categoriesMap = Object.fromEntries(state.categories.map(c => [c.id, c.label]));
  const categoryOrder = state.categories.map(c => c.id);

  const grouped = {};
  for (const catId of categoryOrder) {
    grouped[catId] = {
      id: catId,
      label: categoriesMap[catId] || catId,
      signals: []
    };
  }

  const signalsMap = {};
  if (s && s.signals) {
    s.signals.forEach(sig => {
      signalsMap[sig.id] = sig;
      if (grouped[sig.category]) {
        grouped[sig.category].signals.push(sig);
      } else {
        grouped[sig.category] = { id: sig.category, label: sig.category, signals: [sig] };
      }
    });
  }

  Object.values(grouped).forEach(grp => {
    let worst = 'UNKNOWN';
    grp.signals.forEach(sig => {
      if (sig.status !== 'UNKNOWN') {
        if (worst === 'UNKNOWN' || ['OK', 'WARN', 'CRIT'].indexOf(sig.status) > ['OK', 'WARN', 'CRIT'].indexOf(worst)) {
          worst = sig.status;
        }
      }
    });
    grp.status = worst;
  });

  const presets = (state.configData && state.configData.presets) || [
    { id: 'local-demo-9444', name: 'Local Demo Server (monitor-demo on https://localhost:9444)', baseUrl: 'https://localhost:9444', user: 'monitor', insecureTls: true },
    { id: 'local-9443', name: 'Local Liberty Server (Default HTTPS on https://localhost:9443)', baseUrl: 'https://localhost:9443', user: 'monitor', insecureTls: true },
    { id: 'custom', name: 'Custom / Remote Liberty Server', baseUrl: 'https://', user: 'monitor', insecureTls: false }
  ];

  // Active anomalies: the worst signal of every Warning / Critical category, most severe first
  const anomalies = Object.values(grouped)
    .filter(g => g.status === 'WARN' || g.status === 'CRIT')
    .map(g => ({
      id: g.id,
      label: (CATEGORY_META[g.id] || {}).label || g.label,
      status: g.status,
      signal: [...g.signals].sort(bySeverity)[0],
      count: g.signals.filter(x => x.status === 'WARN' || x.status === 'CRIT').length
    }))
    .sort(bySeverity);
  const topAnomaly = anomalies[0];
  const anomalyTotal = anomalies.reduce((n, a) => n + a.count, 0);
  const hasAnomalies = anomalies.length > 0;

  // role="status" (polite) on purpose: render() rebuilds the DOM every poll and role="alert" would re-announce each time.
  let alertHtml = '';
  if (reachable && hasAnomalies) {
    const kind = anomalies.some(a => a.status === 'CRIT') ? 'error' : 'warning';
    alertHtml = `
      <div class="cds--inline-notification cds--inline-notification--low-contrast cds--inline-notification--${kind}" role="status">
        <div class="cds--inline-notification__details">
          <span class="cds--inline-notification__icon">${statusIconSvg(kind === 'error' ? 'CRIT' : 'WARN', 20)}</span>
          <div class="cds--inline-notification__text-wrapper">
            <span class="cds--inline-notification__title">${anomalyTotal} active anomal${anomalyTotal === 1 ? 'y' : 'ies'}</span>
            <span class="cds--inline-notification__subtitle">${escapeHtml(topAnomaly.label)}: <span title="${escapeAttr(topAnomaly.signal.label)}">${escapeHtml(topAnomaly.signal.label.split(':')[0])}</span> at ${escapeHtml(formatSignal(topAnomaly.signal))}${anomalies.length > 1 ? ` · ${anomalies.length - 1} more categor${anomalies.length === 2 ? 'y' : 'ies'}` : ''}</span>
          </div>
        </div>
        <div class="cds--inline-notification__actions">
          <button type="button" class="cds--inline-notification__action-button" data-jump-category="${topAnomaly.id}">Go to ${escapeHtml(topAnomaly.label)}</button>
          ${anomalies.length > 1 ? `<button type="button" class="cds--inline-notification__action-button" data-show-warnings>Show all</button>` : ''}
        </div>
      </div>`;
  } else if (reachable) {
    alertHtml = `
      <div class="cds--inline-notification cds--inline-notification--low-contrast cds--inline-notification--success" role="status">
        <div class="cds--inline-notification__details">
          <span class="cds--inline-notification__icon">${statusIconSvg('OK', 20)}</span>
          <div class="cds--inline-notification__text-wrapper">
            <span class="cds--inline-notification__title">All measured signals are healthy</span>
          </div>
        </div>
      </div>`;
  }

  // Server context tags (JVM / OS / host IP come from the backend snapshot; absent values are skipped)
  const info = (s && s.info) || {};
  const metaTags = [['JVM', info.jvm, ''], ['OS', info.os, ''], ['Host', info.host, ''], ['Last poll', timestampStr, ' cds--tag--outline']]
    .filter(([, v]) => v)
    .map(([k, v, mod]) => `<span class="cds--tag cds--tag--cool-gray${mod}"><span class="cds--body-compact-01">${k}</span><span class="cds--code-01">${escapeHtml(v)}</span></span>`)
    .join('');

  const pollOk = !state.error;
  const globalStatus = renderStatusBadge(overallStatus, 20);
  const globalStatusHtml = reachable && hasAnomalies
    ? `<button type="button" class="global-status" data-show-warnings title="Show only ${overallStatus === 'CRIT' ? 'critical and warning' : 'warning'} tiles" aria-label="Overall status: ${STATUS_LABELS[overallStatus]}. Show warning tiles">${globalStatus}</button>`
    : globalStatus;

  const controlsHtml = state.activeCategory === null && s ? `
      <div class="global-controls">
        <div class="cds--content-switcher cds--content-switcher--sm" role="tablist" aria-label="Filter by status">
          ${STATUS_FILTERS.map(f => `
            <button type="button" role="tab" id="filter-tab-${f.value}" class="cds--content-switcher-btn${state.statusFilter === f.value ? ' cds--content-switcher--selected' : ''}"
              aria-selected="${state.statusFilter === f.value}" tabindex="${state.statusFilter === f.value ? 0 : -1}" aria-controls="category-grid" data-status-filter="${f.value}">${f.label}</button>
          `).join('')}
        </div>
        <div class="cds--search cds--search--sm" role="search">
          <span class="cds--search-magnifier" aria-hidden="true">${SEARCH_ICON}</span>
          <label class="cds--visually-hidden" for="signal-search">Search categories and signals</label>
          <input type="text" id="signal-search" class="cds--search-input" placeholder="Search categories and signals" autocomplete="off" value="${escapeHtml(state.filterText)}">
          ${state.filterText ? `<button type="button" class="cds--search-close" id="signal-search-clear" aria-label="Clear search">${CLOSE_ICON}</button>` : ''}
        </div>
      </div>` : '';

  let html = `
    <!-- Global status & alert strip -->
    <div class="welcome-hero">
      <div class="welcome-hero__header">
        <div class="welcome-hero__title-group">
          <button type="button" class="btn btn-ghost category-back-btn" id="btn-back-home">${ARROW_LEFT_ICON}<span>All servers</span></button>
          <div>
            <span class="cds--label" style="text-transform: uppercase; color: var(--cds-text-secondary);">Overview Dashboard${state.server && state.server.name ? ' · ' + escapeHtml(state.server.name) : ''}</span>
            <h2 class="cds--productive-heading-04">Server Health Overview</h2>
          </div>
          <span class="target-badge" id="welcome-target-badge" style="cursor:pointer;" title="Click to configure Liberty connection">
            Connected: ${connectedServer} ⚙
          </span>
          <span class="live-badge${pollOk ? '' : ' live-badge--error'}" title="${pollOk ? 'Dashboard refreshes every 5 seconds' : escapeHtml(state.error)}">
            <span class="live-pulse-dot"></span>${pollOk ? 'Live · polling every 5 s' : 'Polling failed · retrying'}
          </span>
        </div>
        <div style="display:flex; align-items:center; gap:var(--cds-spacing-03);">
          ${globalStatusHtml}
        </div>
      </div>

      ${alertHtml}

      ${metaTags ? `<div class="meta-tags">${metaTags}</div>` : ''}

      ${controlsHtml}
    </div>

  `;

  if (state.error && !state.server) {
    html += `
      <div class="banner error">
        <div class="banner__title">Cannot reach the backend</div>
        <div class="banner__subtitle">${state.error}</div>
      </div>
    `;
    root.innerHTML = html;
    bindEvents();
    return;
  }

  if (s) {
    if (!reachable) {
      html += `
        <div class="banner error">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
            <div>
              <div class="banner__title">Liberty is not reachable at ${connectedServer}</div>
              <div class="banner__subtitle">${s.error || 'No response from the server. Click the gear icon or button to check settings.'}</div>
            </div>
            <button type="button" class="btn btn-secondary" id="btn-banner-config" style="flex-shrink:0;">
              Configure Connection ⚙
            </button>
          </div>
        </div>
      `;
    }

    if (state.activeCategory === null) {
      // 1. OVERVIEW VIEW: severity-sorted ClickableTile grid
      const availableCategoryIds = categoryOrder.filter(catId => grouped[catId] && grouped[catId].signals.length > 0);

      const tiles = availableCategoryIds.map(catId => {
        const grp = grouped[catId];
        const meta = CATEGORY_META[catId] || {
          label: grp.label,
          icon: `<svg width="22" height="22" viewBox="0 0 32 32" fill="currentColor"><path d="M16 2a14 14 0 1 0 14 14A14 14 0 0 0 16 2z"/></svg>`,
          description: 'Liberty telemetry category'
        };
        const { primary, sub } = getCategorySummary(catId, signalsMap, grp.signals, reachable);
        const n = grp.signals.length;
        return {
          id: grp.id,
          label: meta.label,
          icon: meta.icon,
          description: meta.description,
          status: grp.status,
          count: `${n} signal${n === 1 ? '' : 's'}`,
          primary: grp.status === 'UNKNOWN' ? 'Not measured' : primary,
          sub: grp.status === 'UNKNOWN' ? unmeasuredNote(catId, grp) : sub,
          graphic: renderCategoryGraphic(catId, grp, signalsMap, state.history),
          bar: renderCategoryBar(catId, grp, signalsMap),
          haystack: [meta.label, meta.description, ...grp.signals.flatMap(sg => [sg.label, sg.id, sg.detail || ''])].join(' ').toLowerCase()
        };
      });

      const logsConfigured = !!(state.configData && state.configData.active && state.configData.active.messagesLog);
      tiles.push({
        id: 'LOGS',
        label: 'Logs & server.xml',
        icon: CATEGORY_META.LOGS.icon,
        description: CATEGORY_META.LOGS.description,
        status: logsConfigured ? 'OK' : 'UNKNOWN',
        count: 'messages.log + server.xml',
        primary: logsConfigured ? 'Live tail' : 'Not configured',
        sub: logsConfigured ? 'Read from the configured messages.log' : 'Set the messages.log path in Connection Settings',
        graphic: '',
        bar: '',
        haystack: 'logs server.xml messages.log configuration'
      });
      const appsTile = appsTileSummary();
      tiles.push({
        id: 'APPS',
        label: CATEGORY_META.APPS.label,
        icon: CATEGORY_META.APPS.icon,
        description: CATEGORY_META.APPS.description,
        status: appsTile.status,
        count: appsTile.count,
        primary: appsTile.primary,
        sub: appsTile.sub,
        graphic: '',
        bar: '',
        haystack: ['applications apps deployed war ear', ...((state.apps && state.apps.apps) || []).map(x => x.name)].join(' ').toLowerCase()
      });
      tiles.push({
        id: 'TRENDS',
        label: 'Trends & Analytics',
        icon: CATEGORY_META.TRENDS.icon,
        description: CATEGORY_META.TRENDS.description,
        status: 'OK',
        count: `${CHARTS_CONFIG.length} charts`,
        primary: `${state.history.length} snapshots`,
        sub: 'Rolling live 5 s time-series',
        graphic: renderMicroSparkline(state.history, 'heap.usedPercent', 110, 32, '#0f62fe', 'trends-preview'),
        bar: '',
        haystack: 'trends analytics charts performance history'
      });

      const filter = state.filterText.toLowerCase().trim();
      const matchesStatus = status => {
        switch (state.statusFilter) {
          case 'warn': return status === 'WARN' || status === 'CRIT';
          case 'ok': return status === 'OK';
          case 'unknown': return status === 'UNKNOWN';
          default: return true;
        }
      };
      // Warning / Critical first (top-left of the grid); backend order is kept inside each severity.
      const visibleTiles = tiles.filter(t => matchesStatus(t.status) && (!filter || t.haystack.includes(filter))).sort(bySeverity);

      html += `
        <section class="section">
          <div class="section__header">
            <div>
              <span class="cds--label" style="text-transform: uppercase; color: var(--cds-text-secondary);">Telemetry Groups</span>
              <h2 class="cds--productive-heading-03">Category Telemetry Overviews</h2>
            </div>
            <span class="cds--helper-text-01 section__count">Showing ${visibleTiles.length} of ${tiles.length}</span>
          </div>

          <div class="category-grid" id="category-grid" role="tabpanel" aria-labelledby="filter-tab-${state.statusFilter}">
            ${visibleTiles.length ? visibleTiles.map(renderCategoryTile).join('') : `
              <div class="tiles-empty cds--body-compact-01">
                No categories match the current filter.
                <button type="button" class="btn btn-ghost btn-sm" data-reset-filters>Clear filters</button>
              </div>`}
          </div>
        </section>
      `;

      // All Signals Directory (follows the same status filter and search as the tiles)
      const allSignals = (s.signals || []).filter(sig => {
        if (!matchesStatus(sig.status)) return false;
        if (!filter) return true;
        return sig.label.toLowerCase().includes(filter) ||
               sig.id.toLowerCase().includes(filter) ||
               (categoriesMap[sig.category] || '').toLowerCase().includes(filter) ||
               (sig.detail || '').toLowerCase().includes(filter);
      });

      html += `
        <section class="section">
          <div class="table-container">
            <div class="table-toolbar">
              <div>
                <div class="table-title">All Signals Directory</div>
                <div class="table-subtitle">Uses the status filter and search above. Click any row to open full technical diagnostics.</div>
              </div>
            </div>
            <table class="data-table">
              <thead>
                <tr>
                  <th>Signal</th>
                  <th>Category</th>
                  <th>Value</th>
                  <th>Status</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                ${allSignals.map(sig => `
                  <tr class="clickable-row" data-signal-id="${sig.id}">
                    <td><strong>${sig.label}</strong></td>
                    <td>${categoriesMap[sig.category] || sig.category}</td>
                    <td>${formatSignal(sig)}</td>
                    <td>${renderStatusBadge(sig.status)}</td>
                    <td>${sig.detail || '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      `;
    } else {
      // 2. CATEGORY DETAIL VIEW: When a specific category is active
      const activeCat = state.activeCategory;
      const isTrends = activeCat === 'TRENDS';
      const isLogs = activeCat === 'LOGS';
      const isApps = activeCat === 'APPS';
      const logsConfigured = !!(state.configData && state.configData.active && state.configData.active.messagesLog);
      const grp = grouped[activeCat] || { id: activeCat, label: activeCat, signals: [], status: 'OK' };
      const meta = CATEGORY_META[activeCat] || {
        label: grp.label,
        icon: `<svg width="24" height="24" viewBox="0 0 32 32" fill="currentColor"><path d="M16 2a14 14 0 1 0 14 14A14 14 0 0 0 16 2z"/></svg>`,
        description: 'Category telemetry detail view',
        chartIds: []
      };

      const availableCategoryIds = categoryOrder.filter(catId => grouped[catId] && grouped[catId].signals.length > 0);

      html += `
        <div class="category-view">
          <!-- Navigation Toolbar & Category Switcher -->
          <div class="category-view__toolbar">
            <button type="button" class="btn btn-secondary category-back-btn" id="btn-back-overview">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M11 14L5 8l6-6 .7.7L6.4 8l5.3 5.3z"/></svg>
              ← Back to All Categories
            </button>

            <div class="category-switcher-chips">
              ${availableCategoryIds.map(cid => `
                <button type="button" class="category-chip ${activeCat === cid ? 'active' : ''}" data-switch-category="${cid}">
                  ${(CATEGORY_META[cid]?.label || cid).split(' ')[0]}
                </button>
              `).join('')}
              <button type="button" class="category-chip ${isApps ? 'active' : ''}" data-switch-category="APPS">
                Apps
              </button>
              <button type="button" class="category-chip ${activeCat === 'TRENDS' ? 'active' : ''}" data-switch-category="TRENDS">
                Trends
              </button>
              <button type="button" class="category-chip ${isLogs ? 'active' : ''}" data-switch-category="LOGS">
                Logs
              </button>
            </div>
          </div>

          <!-- Category Header -->
          <div class="category-view__header">
            <div class="category-view__header-left">
              <div class="category-view__icon-box">
                ${meta.icon}
              </div>
              <div>
                <div class="category-view__eyebrow">Category Telemetry Diagnostics</div>
                <h2 class="cds--productive-heading-04">${meta.label}</h2>
                <p class="category-view__description">${meta.description}</p>
              </div>
            </div>
            <div class="category-view__header-right">
              ${renderStatusBadge(isLogs ? (logsConfigured ? 'OK' : 'UNKNOWN') : (isApps ? appsTileSummary().status : (isTrends ? 'OK' : grp.status)), 20)}
              <div class="category-view__stat-pill">
                ${isLogs ? 'Read-only · secrets masked' : (isApps ? appsTileSummary().count : (isTrends ? `${CHARTS_CONFIG.length} Performance Charts` : `${grp.signals.length} Monitored Signals`))}
              </div>
            </div>
          </div>

          ${isLogs ? `<div id="logs-view-slot"></div>` : isApps ? renderAppsView() : isTrends ? `
            <!-- Full Performance Charts Section -->
            <div class="charts">
              ${CHARTS_CONFIG.map(cfg => renderSvgChart(state.history, cfg)).join('')}
            </div>
          ` : `
            <!-- Category Signals Grid -->
            <div class="category-view__signals">
              <div class="tiles">
                ${[...grp.signals].sort(bySeverity).map(sig => {
                  const measured = sig.value !== null && sig.value !== undefined && Number.isFinite(sig.value);
                  let signalGraphic = '';
                  if (state.history && state.history.length >= 2 && ['probe.responseMs', 'threads.count', 'cpu.load1m', 'http.avgMs', 'jmx.responseMs', 'sessions.active'].includes(sig.id)) {
                    const color = sig.status === 'CRIT' ? '#da1e28' : (sig.status === 'WARN' ? '#b28600' : '#0f62fe');
                    signalGraphic = renderMicroSparkline(state.history, sig.id, 96, 28, color, `tile-${sig.id}`);
                  }

                  return `
                    <a href="#" class="cds--tile cds--tile--clickable signal-tile status-${sig.status}" data-signal-id="${sig.id}" aria-label="${escapeHtml(sig.label)}: ${escapeHtml(formatSignal(sig))}, ${STATUS_LABELS[sig.status] || sig.status}. Open diagnostics">
                      <span class="tile-chevron" aria-hidden="true">${CHEVRON_RIGHT}</span>
                      <div class="signal__label">${sig.label}</div>
                      <div class="tile-status">${renderStatusBadge(sig.status)}</div>
                      <div class="signal__main-row">
                        <div class="signal__value cds--productive-heading-04">${formatSignal(sig)}</div>
                        ${signalGraphic ? `<div class="signal__graphic">${signalGraphic}</div>` : ''}
                      </div>
                      ${sig.unit === '%' && measured ? renderProgressBar(sig.value, sig.status, sig.label) : ''}
                      ${sig.detail ? `<div class="signal__detail cds--helper-text">${sig.detail}</div>` : ''}
                    </a>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Related Category Trend Charts (if configured) -->
            ${(meta.chartIds && meta.chartIds.length > 0) ? `
              <div style="margin-top: var(--cds-spacing-07);">
                <div class="section__header">
                  <h3 class="cds--productive-heading-03">Associated Performance Trends</h3>
                </div>
                <div class="charts">
                  ${CHARTS_CONFIG.filter(cfg => meta.chartIds.includes(cfg.key)).map(cfg => renderSvgChart(state.history, cfg)).join('')}
                </div>
              </div>
            ` : ''}
          `}
        </div>
      `;
    }
  }

  // Render modal if signal selected
  if (state.selectedSignal) {
    html += renderSignalModal(state.selectedSignal);
  }

  // Render connection config modal if open
  if (state.showConfigModal) {
    html += renderConfigModal();
  }

  const prevLogScroll = captureLogScroll();
  root.innerHTML = html;
  attachLogsView(prevLogScroll);
  bindEvents();
}

function bindEvents() {
  bindHomeEvents();

  // Preset select
  const presetSelect = document.getElementById('preset-select');
  if (presetSelect) {
    presetSelect.addEventListener('change', (e) => {
      state.formState.selectedPreset = e.target.value;
      const presets = (state.configData && state.configData.presets) || [];
      const found = presets.find(p => p.id === e.target.value);
      if (found) {
        state.formState.baseUrl = found.baseUrl || '';
        state.formState.user = found.user || 'monitor';
        state.formState.insecureTls = found.insecureTls !== false;
        state.formState.appProbeUrl = found.appProbeUrl || '';
        state.formState.messagesLog = found.messagesLog || '';
        state.formState.diskPaths = (found.diskPaths || []).join(', ');
        state.testFeedback = null;
        render();
      }
    });
  }

  // Inputs
  const urlInput = document.getElementById('cfg-base-url');
  if (urlInput) urlInput.addEventListener('input', e => state.formState.baseUrl = e.target.value);

  const userInput = document.getElementById('cfg-user');
  if (userInput) userInput.addEventListener('input', e => state.formState.user = e.target.value);

  const passInput = document.getElementById('cfg-password');
  if (passInput) passInput.addEventListener('input', e => state.formState.password = e.target.value);

  const tlsInput = document.getElementById('cfg-insecure-tls');
  if (tlsInput) tlsInput.addEventListener('change', e => state.formState.insecureTls = e.target.checked);

  const probeInput = document.getElementById('cfg-app-probe');
  if (probeInput) probeInput.addEventListener('input', e => state.formState.appProbeUrl = e.target.value);

  const logInput = document.getElementById('cfg-messages-log');
  if (logInput) logInput.addEventListener('input', e => state.formState.messagesLog = e.target.value);

  const diskInput = document.getElementById('cfg-disk-paths');
  if (diskInput) diskInput.addEventListener('input', e => state.formState.diskPaths = e.target.value);

  // Advanced settings toggle inside config modal
  const advToggle = document.getElementById('advanced-toggle-btn');
  if (advToggle) {
    advToggle.addEventListener('click', () => {
      state.formState.showAdvanced = !state.formState.showAdvanced;
      render();
    });
  }

  const serverXmlToggle = document.getElementById('serverxml-help-toggle-btn');
  if (serverXmlToggle) {
    serverXmlToggle.addEventListener('click', () => {
      state.formState.showServerXmlHelp = !state.formState.showServerXmlHelp;
      render();
    });
  }

  // Connect & Test buttons
  const btnApply = document.getElementById('btn-apply-connection');
  if (btnApply) btnApply.addEventListener('click', handleConnect);

  const btnTest = document.getElementById('btn-test-connection');
  if (btnTest) btnTest.addEventListener('click', handleTestConnection);

  // Top-right Header Gear Button (Open Connection Config Modal)
  const gearBtn = document.getElementById('btn-open-config');
  if (gearBtn) {
    gearBtn.addEventListener('click', () => {
      state.showConfigModal = true;
      render();
    });
  }

  // Welcome target badge click
  const welcomeBadge = document.getElementById('welcome-target-badge');
  if (welcomeBadge) {
    welcomeBadge.addEventListener('click', () => {
      state.showConfigModal = true;
      render();
    });
  }

  // Banner config button click
  const bannerConfigBtn = document.getElementById('btn-banner-config');
  if (bannerConfigBtn) {
    bannerConfigBtn.addEventListener('click', () => {
      state.showConfigModal = true;
      render();
    });
  }

  // Config Modal Close & Cancel Handlers
  const configModalBackdrop = document.getElementById('config-modal-backdrop');
  if (configModalBackdrop) {
    configModalBackdrop.addEventListener('click', (e) => {
      if (e.target === configModalBackdrop) {
        state.showConfigModal = false;
        render();
      }
    });
  }

  const configCloseBtn = document.getElementById('config-modal-close-btn');
  if (configCloseBtn) configCloseBtn.addEventListener('click', () => { state.showConfigModal = false; render(); });

  const configCancelBtn = document.getElementById('config-modal-cancel-btn');
  if (configCancelBtn) configCancelBtn.addEventListener('click', () => { state.showConfigModal = false; render(); });

  // Global search (categories, signals directory)
  const searchInput = document.getElementById('signal-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.filterText = e.target.value;
      render();
      const inputAgain = document.getElementById('signal-search');
      if (inputAgain) {
        inputAgain.focus();
        inputAgain.setSelectionRange(inputAgain.value.length, inputAgain.value.length);
      }
    });
  }

  const searchClear = document.getElementById('signal-search-clear');
  if (searchClear) {
    searchClear.addEventListener('click', () => {
      state.filterText = '';
      render();
      const inputAgain = document.getElementById('signal-search');
      if (inputAgain) inputAgain.focus();
    });
  }

  // Status filter (ContentSwitcher): click and Left/Right arrow keys
  document.querySelectorAll('[data-status-filter]').forEach(el => {
    el.addEventListener('click', () => {
      state.statusFilter = el.getAttribute('data-status-filter');
      render();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const i = STATUS_FILTERS.findIndex(f => f.value === state.statusFilter);
      const next = STATUS_FILTERS[(i + (e.key === 'ArrowRight' ? 1 : STATUS_FILTERS.length - 1)) % STATUS_FILTERS.length];
      state.statusFilter = next.value;
      render();
      const tab = document.getElementById(`filter-tab-${next.value}`);
      if (tab) tab.focus();
    });
  });

  // Global warning indicator / alert action: show only Warning & Critical tiles
  document.querySelectorAll('[data-show-warnings]').forEach(el => {
    el.addEventListener('click', () => {
      state.activeCategory = null;
      state.statusFilter = 'warn';
      state.filterText = '';
      render();
      const grid = document.getElementById('category-grid');
      if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.querySelectorAll('[data-reset-filters]').forEach(el => {
    el.addEventListener('click', () => {
      state.statusFilter = 'all';
      state.filterText = '';
      render();
    });
  });

  // Alert quick-jump straight into the affected category
  document.querySelectorAll('[data-jump-category]').forEach(el => {
    el.addEventListener('click', () => {
      state.activeCategory = el.getAttribute('data-jump-category');
      render();
    });
  });

  // Toggletips (descriptions)
  document.querySelectorAll('[data-tip-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-tip-toggle');
      setOpenTip(state.openTip === id ? null : id);
    });
  });

  // Category ClickableTiles (Overview -> Detail)
  document.querySelectorAll('[data-category-id]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const catId = el.getAttribute('data-category-id');
      if (catId) {
        state.openTip = null;
        state.activeCategory = catId;
        render();
      }
    });
  });

  // Category Switcher Chips (Detail -> Another Category)
  document.querySelectorAll('[data-switch-category]').forEach(el => {
    el.addEventListener('click', () => {
      const catId = el.getAttribute('data-switch-category');
      if (catId) {
        state.activeCategory = catId;
        render();
      }
    });
  });

  // Back to Overview Button
  const backBtn = document.getElementById('btn-back-overview');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      state.activeCategory = null;
      render();
    });
  }

  // Clickable Signal Tiles & Rows for Modal Inspection
  document.querySelectorAll('[data-signal-id]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const sigId = el.getAttribute('data-signal-id');
      const sig = state.server?.current?.signals?.find(s => s.id === sigId);
      if (sig) {
        state.selectedSignal = sig;
        render();
      }
    });
  });

  // Modal Close & Copy Handlers
  const modalBackdrop = document.getElementById('signal-modal-backdrop');
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) {
        state.selectedSignal = null;
        render();
      }
    });
  }

  const closeBtn = document.getElementById('modal-close-btn');
  if (closeBtn) closeBtn.addEventListener('click', () => { state.selectedSignal = null; render(); });

  const doneBtn = document.getElementById('modal-close-action-btn');
  if (doneBtn) doneBtn.addEventListener('click', () => { state.selectedSignal = null; render(); });

  const copyBtn = document.getElementById('modal-copy-btn');
  if (copyBtn && state.selectedSignal) {
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(JSON.stringify(state.selectedSignal, null, 2))
        .then(() => {
          copyBtn.textContent = 'Copied!';
          setTimeout(() => copyBtn.textContent = 'Copy JSON', 2000);
        });
    });
  }
}

// Click outside an open Toggletip closes it.
document.addEventListener('click', (e) => {
  if (state.openTip && !e.target.closest('.cds--toggletip')) setOpenTip(null);
});

// Global Keydown Listener for ESC to close Toggletips and modals
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (state.openTip) {
      const btn = document.querySelector(`[data-tip-id="${state.openTip}"] .cds--toggletip-button`);
      setOpenTip(null);
      if (btn) btn.focus();
    } else if (state.showAddModal) {
      closeAddModal();
    } else if (state.selectedSignal) {
      state.selectedSignal = null;
      render();
    } else if (state.showConfigModal) {
      state.showConfigModal = false;
      render();
    }
  }
});

// Initial fetch and 5s polling interval
fetchData();
setInterval(fetchData, 5000);
