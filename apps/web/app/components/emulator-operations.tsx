'use client'

import { useCallback, useMemo, useState } from 'react'
import {
  Activity, AlertTriangle, Box, CheckCircle2, CircleGauge, CloudCog, Cpu, Database,
  HardDrive, MemoryStick, RefreshCw, ScanSearch, Server, ShieldCheck, Square, TerminalSquare, Trash2, Wifi, X,
} from 'lucide-react'
import { AdminEmulatorDiagnostics, AdminEmulatorHostStatus, backend, EmulatorDiagnosticSession, EmulatorSessionInspection } from '../../lib/api'
import { useVisiblePolling } from '../hooks/use-visible-polling'

type Props = { onNotice: (message: string) => void }
type Confirmation = { kind: 'cleanup' | 'reset' | 'stop'; session?: EmulatorDiagnosticSession }

function bytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  const unit = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  return `${(value / (1024 ** unit)).toFixed(unit > 1 ? 1 : 0)} ${units[unit]}`
}

function duration(seconds: number) {
  if (seconds < 60) return `${Math.max(0, Math.floor(seconds))}s`
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`
}

function dateTime(value: string) {
  if (!value) return 'Unknown'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function Meter({ value }: { value: number }) {
  const safe = Math.min(100, Math.max(0, value || 0))
  return <div className="emulator-meter" aria-label={`${safe.toFixed(1)} percent used`}><i style={{ width: `${safe}%` }} /></div>
}

export function EmulatorOperations({ onNotice }: Props) {
  const [data, setData] = useState<AdminEmulatorDiagnostics | null>(null)
  const [host, setHost] = useState<AdminEmulatorHostStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [action, setAction] = useState('')
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [inspection, setInspection] = useState<EmulatorSessionInspection | null>(null)
  const [inspecting, setInspecting] = useState('')

  const hostStarting = host?.phase === 'waking' || host?.phase === 'bootstrapping'

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true)
    else setLoading(true)
    try {
      const hostResult = await Promise.allSettled([backend.adminEmulatorHost()]).then(([result]) => result)
      const hostValue = hostResult.status === 'fulfilled' ? hostResult.value : null
      if (hostValue) setHost(hostValue)

      if (hostValue && !hostValue.ready && hostValue.configured) {
        setData(null)
        setError('')
        return
      }

      const diagnosticsResult = await Promise.allSettled([backend.adminEmulator()]).then(([result]) => result)
      if (diagnosticsResult.status === 'fulfilled') {
        setData(diagnosticsResult.value)
        setError('')
      } else {
        setData(null)
        setError(diagnosticsResult.reason instanceof Error ? diagnosticsResult.reason.message : 'Could not reach the emulator host.')
      }
      if (hostResult.status === 'rejected' && diagnosticsResult.status === 'rejected') {
        setError(hostResult.reason instanceof Error ? hostResult.reason.message : 'Could not inspect the preview host.')
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useVisiblePolling(() => load(Boolean(data) || Boolean(host)), hostStarting ? 5_000 : 10_000)

  const staleContainers = useMemo(() => data?.containers.filter((container) => !container.managed) ?? [], [data])

  async function execute() {
    if (!confirmation) return
    const label = confirmation.kind === 'cleanup' ? 'cleanup' : confirmation.kind === 'reset' ? 'reset' : `stop-${confirmation.session?.id}`
    setAction(label)
    setError('')
    try {
      let result: AdminEmulatorDiagnostics
      if (confirmation.kind === 'cleanup') {
        result = await backend.cleanupAdminEmulator()
        onNotice('Stale emulator containers were cleared.')
      } else if (confirmation.kind === 'reset') {
        result = await backend.resetAdminEmulator()
        onNotice('The emulator pool was reset.')
      } else {
        result = await backend.stopAdminEmulatorSession(confirmation.session?.id ?? '')
        onNotice('The emulator session was stopped.')
      }
      setData(result)
      setConfirmation(null)
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : 'The emulator operation failed.')
    } finally {
      setAction('')
    }
  }

  async function inspect(session: EmulatorDiagnosticSession) {
    setInspecting(session.id)
    setError('')
    try {
      setInspection(await backend.inspectAdminEmulatorSession(session.id))
    } catch (inspectionError) {
      setError(inspectionError instanceof Error ? inspectionError.message : 'Could not inspect the emulator session.')
    } finally {
      setInspecting('')
    }
  }

  async function startHost() {
    setAction('start-host')
    setError('')
    try {
      const result = await backend.startAdminEmulatorHost()
      setHost(result)
      onNotice(result.ready ? 'The preview host is ready.' : 'The Codespace is waking. Emulator services will start automatically.')
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : 'Could not start the preview host.')
    } finally {
      setAction('')
    }
  }

  if (loading && !data && !host) {
    return <div className="emulator-ops-loading" aria-busy="true"><RefreshCw className="spin" size={20} /> Connecting to the emulator host…</div>
  }

  return <div className="emulator-ops">
    <div className="emulator-ops-toolbar">
      <div className={`emulator-host-state ${data?.status === 'ready' ? 'ready' : 'down'}`}>
        {data?.status === 'ready' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
        <div><strong>{data?.status === 'ready' ? 'Host is ready' : 'Host needs attention'}</strong><span>{data ? `Checked ${dateTime(data.checked_at)} · uptime ${duration(data.uptime_seconds)}` : 'No host response'}</span></div>
      </div>
      <div className="emulator-host-actions">
        {!host?.ready && <button className="primary-button emulator-host-start" type="button" disabled={!host?.configured || !host.can_start || hostStarting || Boolean(action)} onClick={() => void startHost()}>
          {hostStarting || action === 'start-host' ? <RefreshCw size={15} className="spin" /> : <CloudCog size={15} />}
          {action === 'start-host' ? 'Requesting startup…' : hostStarting ? 'Starting preview host…' : host?.configured ? 'Start preview host' : 'Startup not configured'}
        </button>}
        <button className="secondary-button" type="button" disabled={refreshing || Boolean(action)} onClick={() => void load(true)}><RefreshCw size={15} className={refreshing ? 'spin' : ''} /> Refresh</button>
      </div>
    </div>

    {host && !host.ready && <div className={`emulator-host-lifecycle phase-${host.phase}`}><CloudCog size={17} /><div><strong>{host.message}</strong><span>{host.codespace_name ? `${host.codespace_name} · ${host.codespace_state || host.phase}` : 'Configure the Codespace name and lifecycle token in the backend.'}</span></div></div>}

    {error && <div className="admin-error emulator-ops-error" role="alert"><AlertTriangle size={16} /><span>{error}</span><button type="button" onClick={() => void load(true)}>Try again</button></div>}
    {data?.error && <div className="emulator-health-warning"><AlertTriangle size={16} /><span>{data.error}</span></div>}

    {data && <>
      <div className="emulator-ops-metrics">
        <article><span><Cpu size={18} /></span><div><small>CPU</small><strong>{data.cpu_count} cores</strong><p>1 minute load: {data.load_one.toFixed(2)}</p></div></article>
        <article><span><MemoryStick size={18} /></span><div><small>Memory</small><strong>{data.memory.used_percent.toFixed(1)}%</strong><p>{bytes(data.memory.used_bytes)} of {bytes(data.memory.total_bytes)}</p><Meter value={data.memory.used_percent} /></div></article>
        <article><span><HardDrive size={18} /></span><div><small>Disk</small><strong>{data.disk.used_percent.toFixed(1)}%</strong><p>{bytes(data.disk.available_bytes)} available</p><Meter value={data.disk.used_percent} /></div></article>
        <article><span><CircleGauge size={18} /></span><div><small>Emulator capacity</small><strong>{data.active_sessions + data.starting_sessions} / {data.max_sessions}</strong><p>{data.starting_sessions ? `${data.starting_sessions} starting` : 'No session starting'}</p></div></article>
      </div>

      <div className="emulator-ops-grid">
        <section className="emulator-ops-panel">
          <header><div><h2>Runtime</h2><p>Infrastructure checks that previously required terminal commands.</p></div><Server size={18} /></header>
          <dl className="emulator-runtime-list">
            <div><dt>KVM acceleration</dt><dd className={data.kvm_available ? 'positive' : 'negative'}>{data.kvm_available ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}{data.kvm_available ? 'Available' : 'Unavailable'}</dd></div>
            <div><dt>Docker engine</dt><dd>{data.docker_version || 'Unavailable'}</dd></div>
            <div><dt>Managed sessions</dt><dd>{data.active_sessions}</dd></div>
            <div><dt>Detected containers</dt><dd>{data.containers.length}</dd></div>
            <div><dt>Stale containers</dt><dd className={staleContainers.length ? 'negative' : 'positive'}>{staleContainers.length}</dd></div>
          </dl>
        </section>

        <section className="emulator-ops-panel emulator-maintenance">
          <header><div><h2>Maintenance</h2><p>Only scoped emulator containers are affected.</p></div><ShieldCheck size={18} /></header>
          <button type="button" disabled={!staleContainers.length || Boolean(action) || data.starting_sessions > 0} onClick={() => setConfirmation({ kind: 'cleanup' })}><Trash2 size={16} /><span><strong>Clear stale containers</strong><small>Remove {staleContainers.length} untracked emulator {staleContainers.length === 1 ? 'container' : 'containers'}.</small></span></button>
          <button className="danger" type="button" disabled={Boolean(action) || data.starting_sessions > 0} onClick={() => setConfirmation({ kind: 'reset' })}><RefreshCw size={16} /><span><strong>Reset emulator pool</strong><small>Stop every active emulator and clear its runtime state.</small></span></button>
        </section>
      </div>

      <section className="emulator-ops-panel emulator-sessions">
        <header><div><h2>Sessions</h2><p>Live control-plane records and their Docker containers.</p></div><Activity size={18} /></header>
        {data.sessions.length ? <div className="emulator-session-list">{data.sessions.map((session) => <article key={session.id}>
          <span className={`emulator-session-dot status-${session.status}`} />
          <div className="emulator-session-main"><strong>{session.id}</strong><small>{session.container_name}</small>{session.error && <p>{session.error}</p>}</div>
          <div className="emulator-session-meta"><span>{session.status}</span><small>Expires {dateTime(session.expires_at)}</small></div>
          <div className="emulator-session-actions"><button className="inspect" type="button" disabled={Boolean(action) || Boolean(inspecting)} onClick={() => void inspect(session)}><ScanSearch size={14} className={inspecting === session.id ? 'spin' : ''} /> {inspecting === session.id ? 'Checking…' : 'Run diagnostics'}</button><button type="button" aria-label={`Stop session ${session.id}`} disabled={Boolean(action) || Boolean(inspecting)} onClick={() => setConfirmation({ kind: 'stop', session })}><Square size={14} /> Stop</button></div>
        </article>)}</div> : <div className="emulator-ops-empty"><Box size={21} /><strong>No active emulator sessions</strong><p>The host is available for the next preview.</p></div>}
      </section>

      <section className="emulator-ops-panel emulator-containers">
        <header><div><h2>Container inventory</h2><p>Docker processes carrying the SmartBuilder emulator label.</p></div><Database size={18} /></header>
        {data.containers.length ? <div className="emulator-container-table"><div className="head"><span>Name</span><span>State</span><span>Ownership</span></div>{data.containers.map((container) => <div key={container.id}><span><strong>{container.name}</strong><small>{container.image}</small></span><span>{container.status}</span><span className={container.managed ? 'managed' : 'stale'}>{container.managed ? 'Managed' : 'Stale'}</span></div>)}</div> : <div className="emulator-ops-empty compact"><Box size={19} /><strong>No emulator containers are running</strong></div>}
      </section>
    </>}

    {confirmation && <div className="emulator-confirm-layer" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target && !action) setConfirmation(null) }}>
      <section className="emulator-confirm" role="dialog" aria-modal="true" aria-labelledby="emulator-confirm-title">
        <button className="emulator-confirm-close" type="button" disabled={Boolean(action)} onClick={() => setConfirmation(null)} aria-label="Close confirmation"><X size={17} /></button>
        <span className="emulator-confirm-icon"><AlertTriangle size={21} /></span>
        <h2 id="emulator-confirm-title">{confirmation.kind === 'cleanup' ? 'Clear stale containers?' : confirmation.kind === 'reset' ? 'Reset the emulator pool?' : 'Stop this emulator session?'}</h2>
        <p>{confirmation.kind === 'cleanup' ? 'Only emulator containers no longer tracked by the host will be removed.' : confirmation.kind === 'reset' ? 'Every active emulator session will stop. Users can start a fresh device afterward.' : `Session ${confirmation.session?.id} and its Android device will stop immediately.`}</p>
        <div><button className="secondary-button" type="button" disabled={Boolean(action)} onClick={() => setConfirmation(null)}>Cancel</button><button className="admin-danger-button" type="button" disabled={Boolean(action)} onClick={() => void execute()}>{action ? 'Working…' : confirmation.kind === 'cleanup' ? 'Clear stale' : confirmation.kind === 'reset' ? 'Reset pool' : 'Stop session'}</button></div>
      </section>
    </div>}

    {inspection && <div className="emulator-inspection-layer" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setInspection(null) }}>
      <section className="emulator-inspection" role="dialog" aria-modal="true" aria-labelledby="emulator-inspection-title">
        <header><div><span>Structured runtime report</span><h2 id="emulator-inspection-title">Session diagnostics</h2><p>{inspection.session.id} · checked {dateTime(inspection.checked_at)}</p></div><button type="button" onClick={() => setInspection(null)} aria-label="Close diagnostics"><X size={18} /></button></header>
        <div className="emulator-inspection-scroll">
          <div className="emulator-inspection-summary">
            <article><Server size={17} /><span><small>Container</small><strong>{inspection.container.state || 'Unknown'}</strong><p>{inspection.container.restart_count} restarts · exit {inspection.container.exit_code}</p></span></article>
            <article className={inspection.container.oom_killed ? 'danger' : ''}><MemoryStick size={17} /><span><small>Memory</small><strong>{inspection.container.memory_percent || 'Unknown'}</strong><p>{inspection.container.oom_killed ? 'OOM kill detected' : inspection.container.memory_usage || 'No OOM kill'}</p></span></article>
            <article className={inspection.android.boot_completed === '1' ? '' : 'warning'}><Wifi size={17} /><span><small>Android / ADB</small><strong>{inspection.android.boot_completed === '1' ? 'Booted' : inspection.android.device_status || 'Not ready'}</strong><p>{inspection.android.adb_devices.length} connected device</p></span></article>
            <article className={inspection.android.qemu_processes.length ? '' : 'danger'}><Cpu size={17} /><span><small>QEMU</small><strong>{inspection.android.qemu_processes.length ? 'Running' : 'Not detected'}</strong><p>{inspection.container.cpu_percent || 'No CPU reading'} · {inspection.container.pids || '0'} PIDs</p></span></article>
          </div>

          {inspection.warnings.length > 0 && <div className="emulator-inspection-warnings"><AlertTriangle size={16} /><div><strong>Some checks could not complete</strong>{inspection.warnings.map((warning) => <p key={warning}>{warning}</p>)}</div></div>}

          <div className="emulator-inspection-grid">
            <section><h3>Android device</h3><dl><div><dt>Status file</dt><dd>{inspection.android.device_status || 'No value'}</dd></div><div><dt>Boot completed</dt><dd>{inspection.android.boot_completed || 'No'}</dd></div><div><dt>KVM access</dt><dd>{inspection.android.kvm_access || 'Unavailable'}</dd></div></dl><h4>ADB devices</h4><pre>{inspection.android.adb_devices.join('\n') || 'No devices/emulators found'}</pre></section>
            <section><h3>Memory events</h3><dl>{Object.entries(inspection.memory_events).map(([name, value]) => <div key={name}><dt>{name}</dt><dd className={name.includes('oom') && value > 0 ? 'negative' : ''}>{value}</dd></div>)}</dl><h4>QEMU processes</h4><pre>{inspection.android.qemu_processes.join('\n') || 'No live QEMU process detected'}</pre></section>
          </div>

          <section className="emulator-inspection-logs"><header><TerminalSquare size={16} /><div><h3>Emulator output</h3><p>Recent fixed log tail from the Android container.</p></div></header><div><pre>{inspection.emulator_output.join('\n') || 'No stdout lines available.'}</pre><pre className="stderr">{inspection.emulator_errors.join('\n') || 'No stderr lines available.'}</pre></div></section>
        </div>
      </section>
    </div>}
  </div>
}
