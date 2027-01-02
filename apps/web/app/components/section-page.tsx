'use client'

import { Component, FormEvent, Fragment, memo, type ReactNode, useEffect, useRef, useState } from 'react'
import {
  Activity, AlertTriangle, ArrowLeft, ArrowRight, Box, Camera, Check, CheckCircle2, ChevronDown, ChevronRight, Circle, CircleHelp, Clock3, CloudCog, Copy, ExternalLink,
  Code2, Download, FileArchive, GitBranch, GitCommitHorizontal, KeyRound, Layers3, LoaderCircle, MinusCircle, Plus, Search,
  MonitorPlay, Play, RefreshCw, Rocket, Settings2, ShieldCheck, Smartphone, Store, Terminal, Trash2, UploadCloud, Users, XCircle, Zap,
} from 'lucide-react'
import { backend, Build, BuildDetails, BuildJob, BuildStep, buildTargetLabel, GitHubIntegration, GitHubRepository, normalizePreviewSessionLogs, normalizeWorkspace, PreviewSessionLogs, Project, Settings, Toolchain, Workspace } from '../../lib/api'
import { ProjectRuntimeIcon } from './project-runtime-icon'
import { SettingsPage as ExhaustiveSettingsPage } from './settings-page'
import { useVisiblePolling } from '../hooks/use-visible-polling'

type Props = {
  active: string
  workspace: Workspace
  selectedBuildID: string | null
  selectedProjectID: string | null
  onOpenBuild: (buildID: string) => void
  onOpenProject: (projectID: string) => void
  onNavigate: (label: string) => void
  onWorkspaceChange: (workspace: Workspace) => void
  onNotice: (message: string) => void
  isAdmin?: boolean
  isPageVisible?: boolean
}

function PageHeader({ eyebrow, title, description, action, onAction }: { eyebrow: string; title: string; description: string; action?: string; onAction?: () => void }) {
  return <div className="workspace-page-header"><div><div className="eyebrow"><span className="live-indicator" />{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action && <button className="primary-button" onClick={onAction}><Plus size={15} />{action}</button>}</div>
}

function SummaryTiles({ items }: { items: { label: string; value: string; note: string; icon: typeof Activity }[] }) {
  return <div className="workspace-summary-grid">{items.map(({ label, value, note, icon: Icon }) => <article className="workspace-summary" key={label}><div className="workspace-summary-top"><span>{label}</span><Icon size={17} /></div><strong>{value}</strong><small>{note}</small></article>)}</div>
}

function State({ value }: { value: string }) {
  const good = ['Healthy', 'Connected', 'CI/CD ready', 'Succeeded', 'Ready', 'Live', 'Active', 'Owner', 'Uploaded', 'Signing ready', 'Google Play ready', 'App Store ready'].includes(value)
  const running = ['Building', 'Queued', 'Running', 'Processing'].includes(value)
  const bad = value.includes('Failed') || value === 'Needs attention' || value.endsWith('required')
  return <span className={`workspace-state ${good ? 'state-good' : running ? 'state-running' : bad ? 'state-bad' : ''}`}><i />{value}</span>
}

function EmptyState({ icon: Icon, title, detail, action, onAction }: { icon: typeof Activity; title: string; detail: string; action: string; onAction: () => void }) {
  return <div className="workspace-empty"><div className="simple-page-icon"><Icon size={19} /></div><div><strong>{title}</strong><p>{detail}</p></div><button className="secondary-button" onClick={onAction}>{action} <ArrowRight size={13} /></button></div>
}

function liveDeviceURL(src: string, reloadKey?: number) {
  try {
    const url = new URL(src)
    url.searchParams.set('autoconnect', 'true')
    url.searchParams.set('reconnect', 'true')
    url.searchParams.set('reconnect_delay', '1000')
    url.searchParams.set('resize', 'scale')
    if (reloadKey !== undefined) url.searchParams.set('smartbuilder_view', String(reloadKey))
    return url.toString()
  } catch {
    return src
  }
}

const LiveDeviceFrame = memo(function LiveDeviceFrame({ title, src, reloadKey, zoom, onLoad, onError }: { title: string; src: string; reloadKey: number; zoom: number; onLoad: () => void; onError: () => void }) {
  const style = zoom > 1 ? { transform: `scale(${zoom})`, transformOrigin: '28% 43%' } : undefined
  return <iframe key={reloadKey} title={title} src={liveDeviceURL(src, reloadKey)} style={style} allow="clipboard-read; clipboard-write; fullscreen" allowFullScreen onLoad={onLoad} onError={onError} />
})

const defaultToolchain: Toolchain = {
  flutter_channel: 'stable',
  flutter_version: '',
  java_version: '',
  node_version: '',
  gradle_version: '',
  android_gradle_plugin_version: '',
  kotlin_version: '',
}

const flutterVersionOptions = [
  { value: '', label: 'Auto-detect from repository' },
  { value: '3.50.3', label: 'Flutter 3.50.3' },
  { value: '3.50.0', label: 'Flutter 3.50.0' },
]
const javaVersionOptions = [
  { value: '', label: 'Auto-detect from repository' },
  { value: '17', label: 'Java 17 (LTS)' },
  { value: '21', label: 'Java 21 (LTS)' },
  { value: '25', label: 'Java 25 (LTS)' },
]
const nodeVersionOptions = [
  { value: '', label: 'Auto-detect from repository' },
  { value: '22', label: 'Node.js 22 (LTS)' },
  { value: '24', label: 'Node.js 24 (LTS)' },
  { value: '26', label: 'Node.js 26 (LTS)' },
]
const gradleVersionOptions = [
  { value: '', label: 'Auto-detect from repository' },
  { value: '8.11.1', label: 'Gradle 8.11.1' },
  { value: '8.13', label: 'Gradle 8.13' },
  { value: '9.3.1', label: 'Gradle 9.3.1' },
  { value: '9.4.1', label: 'Gradle 9.4.1' },
  { value: '9.5.0', label: 'Gradle 9.5.0 (recommended)' },
  { value: '9.6.0', label: 'Gradle 9.6.0' },
  { value: '9.9.4', label: 'Gradle 9.9.4' },
]
const androidGradlePluginOptions = [
  { value: '', label: 'Auto-detect from repository' },
  { value: '8.9.3', label: 'AGP 8.9.3' },
  { value: '8.13.2', label: 'AGP 8.13.2' },
  { value: '9.1.1', label: 'AGP 9.1.1 (Flutter 3.50 compatible)' },
  { value: '9.2.1', label: 'AGP 9.2.1' },
  { value: '9.3.3', label: 'AGP 9.3.3' },
  { value: '9.4.1', label: 'AGP 9.4.1' },
]
const kotlinVersionOptions = [
  { value: '', label: 'Auto-detect from repository' },
  { value: '2.1.0', label: 'Kotlin 2.1.0' },
  { value: '2.2.0', label: 'Kotlin 2.2.0' },
  { value: '2.3.0', label: 'Kotlin 2.3.0' },
]
const recommendedGradleByAGP: Record<string, string> = {
  '8.9.3': '8.11.1',
  '8.13.2': '8.13',
  '9.1.1': '9.5.0',
  '9.2.1': '9.5.0',
  '9.3.3': '9.5.0',
  '9.4.1': '9.6.0',
}

async function fileToBase64(file: File) {
  const buffer = await file.arrayBuffer()
  let binary = ''
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return btoa(binary)
}

function requiredFile(data: FormData, name: string) {
  const value = data.get(name)
  if (!(value instanceof File) || value.size === 0) throw new Error('Choose every required credential file before saving.')
  return value
}

function VersionSelect({ label, name, selected, options, onSelect, hint }: { label: string; name: string; selected: string; options: { value: string; label: string }[]; onSelect: (nextValue: string) => void; hint?: string }) {
  const availableOptions = selected && !options.some((option) => option.value === selected)
    ? [{ value: selected, label: `${selected} (currently saved)` }, ...options]
    : options
  return <label className="settings-field">{label}<select name={name} value={selected} onChange={(event) => onSelect(event.target.value)}>{availableOptions.map((option) => <option key={`${name}-${option.value || 'default'}`} value={option.value}>{option.label}</option>)}</select>{hint && <small>{hint}</small>}</label>
}

function toolchainFromForm(data: FormData): Toolchain {
  return {
    flutter_channel: String(data.get('flutter_channel') || 'stable') as Toolchain['flutter_channel'],
    flutter_version: String(data.get('flutter_version') || ''),
    java_version: String(data.get('java_version') || ''),
    node_version: String(data.get('node_version') || ''),
    gradle_version: String(data.get('gradle_version') || ''),
    android_gradle_plugin_version: String(data.get('android_gradle_plugin_version') || ''),
    kotlin_version: String(data.get('kotlin_version') || ''),
  }
}

function ToolchainFields({ value, onChange, runtime = 'mobile' }: { value?: Toolchain; onChange?: (toolchain: Toolchain) => void; runtime?: string }) {
  const [internalToolchain, setInternalToolchain] = useState(defaultToolchain)
  const toolchain = value ?? internalToolchain
  const setToolchain = (nextToolchain: Toolchain) => onChange ? onChange(nextToolchain) : setInternalToolchain(nextToolchain)
  const update = (field: keyof Toolchain, nextValue: string) => setToolchain({ ...toolchain, [field]: nextValue })
  const updateAndroidGradlePlugin = (nextValue: string) => setToolchain({
    ...toolchain,
    android_gradle_plugin_version: nextValue,
    gradle_version: nextValue === '' ? '' : recommendedGradleByAGP[nextValue] ?? toolchain.gradle_version,
  })
  const runtimeSelected = runtime !== 'mobile'
  const reactNative = runtime.toLowerCase().includes('react native')
  return <div className="toolchain-fields">
    {(!runtimeSelected || !reactNative) && <label className="settings-field">Flutter channel<select name="flutter_channel" value={toolchain.flutter_channel} onChange={(event) => update('flutter_channel', event.target.value)}><option value="stable">Stable</option><option value="beta">Beta</option><option value="master">Master</option></select></label>}
    {(!runtimeSelected || !reactNative) && <VersionSelect label="Flutter SDK version" name="flutter_version" selected={toolchain.flutter_version} options={flutterVersionOptions} onSelect={(nextValue) => update('flutter_version', nextValue)} hint="Auto reads FVM configuration first, then follows the selected Flutter channel." />}
    <VersionSelect label="Java version" name="java_version" selected={toolchain.java_version} options={javaVersionOptions} onSelect={(nextValue) => update('java_version', nextValue)} hint="Auto reads Java version files and Gradle JVM configuration, then uses a compatible fallback." />
    {(!runtimeSelected || reactNative) && <VersionSelect label="Node.js version" name="node_version" selected={toolchain.node_version} options={nodeVersionOptions} onSelect={(nextValue) => update('node_version', nextValue)} hint="Auto reads .nvmrc, .node-version, Volta, or package.json engines.node." />}
    <VersionSelect label="Gradle version" name="gradle_version" selected={toolchain.gradle_version} options={gradleVersionOptions} onSelect={(nextValue) => update('gradle_version', nextValue)} hint="SmartBuilder selects a compatible recommendation when AGP changes." />
    <VersionSelect label="Android Gradle Plugin" name="android_gradle_plugin_version" selected={toolchain.android_gradle_plugin_version} options={androidGradlePluginOptions} onSelect={updateAndroidGradlePlugin} />
    <VersionSelect label="Kotlin version" name="kotlin_version" selected={toolchain.kotlin_version} options={kotlinVersionOptions} onSelect={(nextValue) => update('kotlin_version', nextValue)} />
  </div>
}

function ProjectToolchainEditor({ projectID, runtime = 'mobile', initial, onWorkspaceChange, onNotice }: { projectID: string; runtime?: string; initial: Toolchain; onWorkspaceChange: (workspace: Workspace) => void; onNotice: (message: string) => void }) {
  const [toolchain, setToolchain] = useState(initial)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError('')
    try {
      const result = await backend.updateProjectToolchain(projectID, toolchain)
      onWorkspaceChange(result.workspace); onNotice('Project build versions saved. They will be applied to the next build.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save build versions.')
    } finally { setPending(false) }
  }
  return <section className="workspace-panel project-toolchain-panel"><div className="workspace-panel-heading"><div><h2>Build toolchain</h2><p>Use repository-detected versions automatically or choose an explicit override for this {runtime} project.</p></div></div><form className="project-toolchain-form" onSubmit={save}><ToolchainFields runtime={runtime} value={toolchain} onChange={setToolchain} />{error && <p className="auth-message auth-message-error" role="alert">{error}</p>}<div className="settings-save-row"><span>Auto-detect is recommended and follows the toolchain committed to the repository.</span><button className="primary-button" disabled={pending}>{pending ? <LoaderCircle className="auth-spinner" size={15} /> : <Check size={15} />}{pending ? 'Saving…' : 'Save versions'}</button></div></form></section>
}

function ProjectReleaseEditor({ project, onWorkspaceChange, onNotice }: { project: Project; onWorkspaceChange: (workspace: Workspace) => void; onNotice: (message: string) => void }) {
  const [androidPending, setAndroidPending] = useState(false)
  const [iosPending, setIOSPending] = useState(false)
  const [androidError, setAndroidError] = useState('')
  const [iosError, setIOSError] = useState('')
  const release = project.release ?? {
    android_signing_configured: false,
    google_play_configured: false,
    ios_signing_configured: false,
    app_store_configured: false,
  }
  const hasAndroid = project.platform.toLowerCase().includes('android')
  const hasIOS = project.platform.toLowerCase().includes('ios')
  const [releaseTab, setReleaseTab] = useState<'android' | 'ios'>(hasAndroid ? 'android' : 'ios')
  const activeTab: 'android' | 'ios' = releaseTab === 'ios' && hasIOS ? 'ios' : hasAndroid ? 'android' : 'ios'

  async function saveAndroid(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setAndroidPending(true); setAndroidError('')
    const data = new FormData(event.currentTarget)
    try {
      const keystore = requiredFile(data, 'keystore')
      const serviceAccount = data.get('service_account')
      const result = await backend.configureAndroidRelease(project.id, {
        keystore_base64: await fileToBase64(keystore),
        keystore_password: String(data.get('keystore_password') || ''),
        key_alias: String(data.get('key_alias') || ''),
        key_password: String(data.get('key_password') || ''),
        package_name: String(data.get('package_name') || ''),
        google_play_track: String(data.get('google_play_track') || 'internal'),
        google_play_service_account_json: serviceAccount instanceof File && serviceAccount.size > 0 ? await serviceAccount.text() : undefined,
      })
      onWorkspaceChange(result.workspace)
      onNotice('Android signing credentials were encrypted by GitHub and the release setup is ready.')
      event.currentTarget.reset()
    } catch (requestError) {
      setAndroidError(requestError instanceof Error ? requestError.message : 'Could not save Android release credentials.')
    } finally { setAndroidPending(false) }
  }

  async function saveIOS(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setIOSPending(true); setIOSError('')
    const data = new FormData(event.currentTarget)
    try {
      const certificate = requiredFile(data, 'certificate')
      const profile = requiredFile(data, 'provisioning_profile')
      const apiKey = data.get('app_store_private_key')
      const result = await backend.configureIOSRelease(project.id, {
        certificate_base64: await fileToBase64(certificate),
        certificate_password: String(data.get('certificate_password') || ''),
        provisioning_profile_base64: await fileToBase64(profile),
        provisioning_profile_name: String(data.get('provisioning_profile_name') || ''),
        team_id: String(data.get('team_id') || ''),
        bundle_id: String(data.get('bundle_id') || ''),
        app_store_key_id: String(data.get('app_store_key_id') || '') || undefined,
        app_store_issuer_id: String(data.get('app_store_issuer_id') || '') || undefined,
        app_store_private_key_base64: apiKey instanceof File && apiKey.size > 0 ? await fileToBase64(apiKey) : undefined,
      })
      onWorkspaceChange(result.workspace)
      onNotice('iOS signing credentials were encrypted by GitHub and the release setup is ready.')
      event.currentTarget.reset()
    } catch (requestError) {
      setIOSError(requestError instanceof Error ? requestError.message : 'Could not save iOS release credentials.')
    } finally { setIOSPending(false) }
  }

  return <section className="workspace-panel project-release-panel"><div className="workspace-panel-heading"><div><h2>Signing &amp; publishing</h2><p>Configure signed packages and direct store uploads. Secret values are encrypted into GitHub Actions and are never stored in SmartBuilder.</p></div><KeyRound size={18} /></div>{hasAndroid && hasIOS && <div className="release-tabs" role="tablist" aria-label="Release platform"><button type="button" role="tab" aria-selected={activeTab === 'android'} className={`release-tab ${activeTab === 'android' ? 'is-active' : ''}`} onClick={() => setReleaseTab('android')}><Smartphone size={14} /><span>Android</span></button><button type="button" role="tab" aria-selected={activeTab === 'ios'} className={`release-tab ${activeTab === 'ios' ? 'is-active' : ''}`} onClick={() => setReleaseTab('ios')}><Store size={14} /><span>iOS</span></button></div>}<div className="release-config-grid release-config-single">
    {hasAndroid && activeTab === 'android' && <form className="release-config-card" onSubmit={saveAndroid}><div className="release-config-heading"><span><Smartphone size={17} /></span><div><h3>Android release</h3><p>Sign APK/AAB files and optionally publish AAB releases to Google Play.</p></div></div><div className="release-status-row"><State value={release.android_signing_configured ? 'Signing ready' : 'Signing required'} /><State value={release.google_play_configured ? 'Google Play ready' : 'Google Play optional'} /></div><div className="release-fields"><label className="settings-field">Keystore (.jks or .keystore)<input name="keystore" type="file" accept=".jks,.keystore,application/octet-stream" required /></label><label className="settings-field">Keystore password<input name="keystore_password" type="password" autoComplete="new-password" required /></label><label className="settings-field">Key alias<input name="key_alias" required /></label><label className="settings-field">Key password<input name="key_password" type="password" autoComplete="new-password" required /></label><label className="settings-field">Android package name<input name="package_name" defaultValue={release.android_package_name ?? ''} placeholder="com.company.app" required /></label><label className="settings-field">Default Play track<select name="google_play_track" defaultValue={release.google_play_track ?? 'internal'}><option value="internal">Internal testing</option><option value="alpha">Closed testing · Alpha</option><option value="beta">Open testing · Beta</option><option value="production">Production</option></select></label><label className="settings-field release-wide-field">Google Play service account JSON <small>Optional until you want direct publishing.</small><input name="service_account" type="file" accept=".json,application/json" /></label></div>{androidError && <p className="auth-message auth-message-error" role="alert">{androidError}</p>}<button className="primary-button release-save-button" disabled={androidPending}>{androidPending ? <LoaderCircle className="auth-spinner" size={15} /> : <UploadCloud size={15} />}{androidPending ? 'Encrypting credentials…' : release.android_signing_configured ? 'Replace Android credentials' : 'Configure Android signing'}</button></form>}
    {hasIOS && activeTab === 'ios' && <form className="release-config-card" onSubmit={saveIOS}><div className="release-config-heading"><span><Store size={17} /></span><div><h3>iOS release</h3><p>Create signed IPA files and optionally upload them to App Store Connect/TestFlight.</p></div></div><div className="release-status-row"><State value={release.ios_signing_configured ? 'Signing ready' : 'Signing required'} /><State value={release.app_store_configured ? 'App Store ready' : 'App Store optional'} /></div><div className="release-fields"><label className="settings-field">Distribution certificate (.p12)<input name="certificate" type="file" accept=".p12,application/x-pkcs12" required /></label><label className="settings-field">Certificate password<input name="certificate_password" type="password" autoComplete="new-password" required /></label><label className="settings-field">Provisioning profile<input name="provisioning_profile" type="file" accept=".mobileprovision,application/octet-stream" required /></label><label className="settings-field">Profile name<input name="provisioning_profile_name" placeholder="App Store Profile" required /></label><label className="settings-field">Apple Team ID<input name="team_id" required /></label><label className="settings-field">Bundle ID<input name="bundle_id" defaultValue={release.ios_bundle_id ?? ''} placeholder="com.company.app" required /></label><div className="release-subheading release-wide-field"><strong>App Store Connect API</strong><span>Optional until you want direct TestFlight/App Store uploads. Supply all three values together.</span></div><label className="settings-field">API key ID<input name="app_store_key_id" /></label><label className="settings-field">Issuer ID<input name="app_store_issuer_id" /></label><label className="settings-field release-wide-field">Private key (.p8)<input name="app_store_private_key" type="file" accept=".p8,application/octet-stream" /></label></div>{iosError && <p className="auth-message auth-message-error" role="alert">{iosError}</p>}<button className="primary-button release-save-button" disabled={iosPending}>{iosPending ? <LoaderCircle className="auth-spinner" size={15} /> : <UploadCloud size={15} />}{iosPending ? 'Encrypting credentials…' : release.ios_signing_configured ? 'Replace iOS credentials' : 'Configure iOS signing'}</button></form>}
  </div><div className="release-security-note"><ShieldCheck size={15} /><span>Your GitHub App needs <strong>Repository permissions → Secrets: Read and write</strong>. Google Play uploads are released to the chosen track; Apple uploads arrive in App Store Connect/TestFlight and still follow Apple processing and review.</span></div></section>
}

function DeleteProjectAction({ project, onWorkspaceChange, onNavigate, onNotice, redirectAfterDelete = false }: { project: Project; onWorkspaceChange: (workspace: Workspace) => void; onNavigate: (label: string) => void; onNotice: (message: string) => void; redirectAfterDelete?: boolean }) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !pending) setOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open, pending])

  async function deleteProject() {
    setPending(true)
    setError('')
    try {
      const result = await backend.deleteProject(project.id)
      onWorkspaceChange(result.workspace)
      setOpen(false)
      onNotice(`${project.name} was deleted.`)
      if (redirectAfterDelete) onNavigate('Projects')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not delete this project.')
    } finally {
      setPending(false)
    }
  }

  return <>
    <button type="button" className="text-button project-delete-action" onClick={(event) => { event.stopPropagation(); setError(''); setOpen(true) }} aria-label={`Delete ${project.name}`}><Trash2 size={13} />Delete</button>
    {open && <div className="project-delete-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) setOpen(false) }} onClick={(event) => event.stopPropagation()}>
      <section className="project-delete-modal" role="dialog" aria-modal="true" aria-labelledby={`delete-project-title-${project.id}`} aria-describedby={`delete-project-description-${project.id}`}>
        <span className="project-delete-modal-icon"><Trash2 size={20} /></span>
        <div className="project-delete-modal-copy">
          <span className="project-delete-modal-eyebrow">Delete project</span>
          <h2 id={`delete-project-title-${project.id}`}>Delete {project.name}?</h2>
          <p id={`delete-project-description-${project.id}`}>This removes the project and its stored builds, artifacts, previews, and linked deployments. This action cannot be undone.</p>
        </div>
        {error && <div className="project-delete-modal-error" role="alert"><AlertTriangle size={15} /><span>{error}</span></div>}
        <div className="project-delete-modal-actions">
          <button type="button" className="secondary-button" onClick={() => setOpen(false)} disabled={pending}>Cancel</button>
          <button type="button" className="project-delete-confirm" onClick={() => void deleteProject()} disabled={pending}>{pending ? <LoaderCircle className="auth-spinner" size={14} /> : <Trash2 size={14} />}{pending ? 'Deleting…' : 'Delete project'}</button>
        </div>
      </section>
    </div>}
  </>
}

function DeleteBuildAction({ build, onWorkspaceChange, onNavigate, onNotice }: { build: Build; onWorkspaceChange: (workspace: Workspace) => void; onNavigate: (label: string) => void; onNotice: (message: string) => void }) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const active = build.status === 'Queued' || build.status === 'Running'

  useEffect(() => {
    if (!open) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !pending) setOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open, pending])

  async function deleteBuild() {
    setPending(true)
    setError('')
    try {
      const result = await backend.deleteBuild(build.id)
      onWorkspaceChange(result.workspace)
      setOpen(false)
      onNotice(`${build.app} build was deleted.`)
      onNavigate('Builds')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not delete this build.')
    } finally {
      setPending(false)
    }
  }

  return <>
    <button type="button" className="text-button build-delete-action" onClick={(event) => { event.stopPropagation(); setError(''); setOpen(true) }} disabled={active} aria-label={active ? `Cancel ${build.app} build before deleting` : `Delete ${build.app} build`} title={active ? 'Cancel this build before deleting it' : 'Delete build'}><Trash2 size={13} />Delete</button>
    {open && <div className="project-delete-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) setOpen(false) }} onClick={(event) => event.stopPropagation()}>
      <section className="project-delete-modal" role="dialog" aria-modal="true" aria-labelledby={`delete-build-title-${build.id}`} aria-describedby={`delete-build-description-${build.id}`}>
        <span className="project-delete-modal-icon"><Trash2 size={20} /></span>
        <div className="project-delete-modal-copy">
          <span className="project-delete-modal-eyebrow">Delete build</span>
          <h2 id={`delete-build-title-${build.id}`}>Delete this build?</h2>
          <p id={`delete-build-description-${build.id}`}>This removes the build record and its linked artifacts, previews, and deployments from SmartBuilder. The GitHub Actions run itself is not deleted.</p>
        </div>
        {error && <div className="project-delete-modal-error" role="alert"><AlertTriangle size={15} /><span>{error}</span></div>}
        <div className="project-delete-modal-actions">
          <button type="button" className="secondary-button" onClick={() => setOpen(false)} disabled={pending}>Cancel</button>
          <button type="button" className="project-delete-confirm" onClick={() => void deleteBuild()} disabled={pending}>{pending ? <LoaderCircle className="auth-spinner" size={14} /> : <Trash2 size={14} />}{pending ? 'Deleting…' : 'Delete build'}</button>
        </div>
      </section>
    </div>}
  </>
}

function Projects({ workspace, onNavigate, onOpenProject, onWorkspaceChange, onNotice }: Props) {
  const readyProjects = workspace.projects.filter((project) => project.cicd_ready)
  const activeBuilds = workspace.builds.filter((build) => build.status === 'Queued' || build.status === 'Running')
  return <><PageHeader eyebrow="WORKSPACE / PROJECTS" title="Projects" description="Repositories verified for SmartBuilder and GitHub Actions." action="Connect project" onAction={() => onNavigate('New project')} /><SummaryTiles items={[{ label: 'All projects', value: String(workspace.projects.length), note: 'Across your workspace', icon: Layers3 }, { label: 'CI/CD ready', value: String(readyProjects.length), note: 'Verified repositories', icon: GitBranch }, { label: 'Building now', value: String(activeBuilds.length), note: 'Queued or running', icon: Activity }]} /><section className="workspace-panel"><div className="workspace-panel-heading"><div><h2>All projects</h2><p>Select a project to review its complete CI/CD setup.</p></div></div><div className="workspace-project-list">{workspace.projects.map((project) => <div className="workspace-project-row workspace-project-button" key={project.id} role="button" tabIndex={0} onClick={() => onOpenProject(project.id)} onKeyDown={(event) => { if (event.target !== event.currentTarget) return; if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpenProject(project.id) } }}><ProjectRuntimeIcon runtime={project.runtime} /><div className="workspace-project-name"><strong>{project.name}</strong><span><GitBranch size={12} />{project.repo}</span></div><span className="workspace-project-platform">{project.platform}<small>{project.runtime}</small></span><State value={project.cicd_ready ? 'CI/CD ready' : 'Setup required'} /><span className="workspace-project-time">{project.workflow_file ?? 'Workflow missing'}</span><span className="project-row-actions"><button type="button" className="text-button project-row-action" onClick={(event) => { event.stopPropagation(); onOpenProject(project.id) }}>View project <ArrowRight size={13} /></button><DeleteProjectAction project={project} onWorkspaceChange={onWorkspaceChange} onNavigate={onNavigate} onNotice={onNotice} /></span></div>)}{workspace.projects.length === 0 && <EmptyState icon={Layers3} title="No projects connected" detail="Install the GitHub App and verify your first mobile repository." action="Connect a project" onAction={() => onNavigate('New project')} />}</div></section></>
}

function ProjectPlatformSetup({ project, onWorkspaceChange, onNotice }: { project: Project; onWorkspaceChange: (workspace: Workspace) => void; onNotice: (message: string) => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const hasIOS = project.platform.toLowerCase().includes('ios')

  async function configureIOS() {
    setPending(true); setError('')
    try {
      const result = await backend.updateProjectPlatform(project.id, 'iOS · Android')
      onWorkspaceChange(result.workspace)
      onNotice('iOS support configured. You can now start an iOS build.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not configure iOS support.')
    } finally { setPending(false) }
  }

  if (hasIOS) return <><div className="project-platform-setup project-platform-ready"><span><CheckCircle2 size={15} /></span><div><strong>iOS builds enabled</strong><p>SmartBuilder can run iOS builds on GitHub&apos;s macOS runners. Add Apple credentials below for signed IPA and store publishing.</p></div></div><ProjectReleaseEditor project={project} onWorkspaceChange={onWorkspaceChange} onNotice={onNotice} /></>

  return <><div className="project-platform-setup"><div><strong>Add iOS builds</strong><p>SmartBuilder will commit the iOS build script and keep Android enabled.</p></div>{error && <p className="auth-message auth-message-error" role="alert">{error}</p>}<button type="button" className="primary-button" onClick={configureIOS} disabled={pending}>{pending ? <LoaderCircle className="auth-spinner" size={15} /> : <Smartphone size={15} />}{pending ? 'Configuring iOS…' : 'Configure iOS'}</button><small>After iOS is enabled, add Apple signing and App Store Connect credentials on this page.</small></div><ProjectReleaseEditor project={project} onWorkspaceChange={onWorkspaceChange} onNotice={onNotice} /></>
}

function ProjectDetailsView({ workspace, selectedProjectID, onNavigate, onOpenBuild, onWorkspaceChange, onNotice }: Props) {
  const project = workspace.projects.find((item) => item.id === selectedProjectID) ?? workspace.projects[0]
  if (!project) return <><PageHeader eyebrow="WORKSPACE / PROJECT" title="Project details" description="Review repository and CI/CD configuration." /><section className="workspace-panel"><EmptyState icon={Layers3} title="Project not found" detail="Return to your project list and choose a connected repository." action="View projects" onAction={() => onNavigate('Projects')} /></section></>

  const builds = workspace.builds.filter((build) => build.project_id === project.id)
  const succeeded = builds.filter((build) => build.status === 'Succeeded').length
  const successRate = builds.length ? Math.round(succeeded / builds.length * 100) : 0
  const platform = project.platform.toLowerCase()
  const scripts = [platform.includes('android') ? '.smartbuilder/build-android.sh' : '', platform.includes('ios') ? '.smartbuilder/build-ios.sh' : ''].filter(Boolean)
  const workflowPath = project.workflow_file ? `.github/workflows/${project.workflow_file}` : 'Not installed'
  return <>
    <PageHeader eyebrow="WORKSPACE / PROJECT" title={project.name} description={project.repo} action="Start a build" onAction={() => onNavigate('New build')} />
    <SummaryTiles items={[
      { label: 'CI/CD status', value: project.cicd_ready ? 'Ready' : 'Setup required', note: project.cicd_ready ? 'GitHub Actions verified' : 'Configuration incomplete', icon: ShieldCheck },
      { label: 'Builds', value: String(builds.length), note: 'For this project', icon: Activity },
      { label: 'Success rate', value: `${successRate}%`, note: builds.length ? 'Across project history' : 'No completed builds yet', icon: CheckCircle2 },
    ]} />
    <div className="project-detail-layout">
      <div className="project-detail-main">
        <section className="workspace-panel project-setup-panel">
          <div className="workspace-panel-heading">
            <div><h2>Project setup</h2><p>Everything SmartBuilder configured for this repository.</p></div>
            <State value={project.cicd_ready ? 'CI/CD ready' : 'Setup required'} />
          </div>
          <div className="project-setup-list">
            <article>
              <span><CheckCircle2 size={17} /></span>
              <div><strong>GitHub App access</strong><p>{project.cicd_ready ? 'SmartBuilder can access this repository and dispatch workflows.' : 'GitHub App access must be verified for this repository.'}</p></div>
              <State value={project.cicd_ready ? 'Connected' : 'Needs attention'} />
            </article>
            <article>
              <span><GitBranch size={17} /></span>
              <div><strong>GitHub Actions workflow</strong><p><code>{workflowPath}</code></p></div>
              <State value={project.workflow_file ? 'Active' : 'Needs attention'} />
            </article>
            {scripts.map((script) => <article key={script}>
              <span><Code2 size={17} /></span>
              <div><strong>{script.includes('android') ? 'Android build script' : 'iOS build script'}</strong><p><code>{script}</code></p></div>
              <State value="Ready" />
            </article>)}
            <article>
              <span><Rocket size={17} /></span>
              <div><strong>Build orchestration</strong><p>SmartBuilder can start builds and track every GitHub Actions job and step.</p></div>
              <State value={project.cicd_ready ? 'Ready' : 'Setup required'} />
            </article>
          </div>
        </section>
        <ProjectToolchainEditor key={project.id} projectID={project.id} runtime={project.runtime} initial={project.toolchain ?? defaultToolchain} onWorkspaceChange={onWorkspaceChange} onNotice={onNotice} />
        <section className="workspace-panel project-builds-panel">
          <div className="workspace-panel-heading">
            <div><h2>Recent builds <span className="section-count">{builds.length}</span></h2><p>Build activity belonging only to this project.</p></div>
            {builds.length > 0 && <button className="text-button" onClick={() => onNavigate('Builds')}>All builds <ArrowRight size={13} /></button>}
          </div>
          {builds.length > 0 ? <div className="workspace-table-wrap">
            <table className="workspace-table">
              <thead><tr><th>BRANCH / COMMIT</th><th>PLATFORM / OUTPUT</th><th>STATUS</th><th>DURATION</th><th /></tr></thead>
              <tbody>{builds.slice(0, 5).map((build) => <tr key={build.id}>
                <td><strong>{build.branch}</strong><small><GitCommitHorizontal size={12} />{build.commit}</small></td>
                <td>{buildTargetLabel(build)}</td>
                <td><State value={build.status} /></td>
                <td>{build.duration}</td>
                <td><button className="text-button" onClick={() => onOpenBuild(build.id)}>View steps <ArrowRight size={13} /></button></td>
              </tr>)}</tbody>
            </table>
          </div> : <EmptyState icon={Activity} title="No builds for this project" detail="The repository is connected and ready for its first build." action="Start a build" onAction={() => onNavigate('New build')} />}
        </section>
      </div>
      <aside className="workspace-panel project-config-panel">
        <div className="workspace-panel-heading"><div><h2>Configuration</h2><p>Current project settings.</p></div></div>
        <dl>
          <div><dt>Repository</dt><dd>{project.repo}</dd></div>
          <div><dt>Platform</dt><dd>{project.platform}</dd></div>
          <div><dt>Runtime</dt><dd>{project.runtime}</dd></div>
          <div><dt>Workflow</dt><dd>{project.workflow_file ?? 'Not configured'}</dd></div>
          <div><dt>Connection</dt><dd>{project.status}</dd></div>
        </dl>
        <ProjectPlatformSetup project={project} onWorkspaceChange={onWorkspaceChange} onNotice={onNotice} />
        <a className="secondary-button project-repository-link" href={`https://github.com/${project.repo}`} target="_blank" rel="noreferrer">Open repository <ExternalLink size={13} /></a>
        <DeleteProjectAction project={project} onWorkspaceChange={onWorkspaceChange} onNavigate={onNavigate} onNotice={onNotice} redirectAfterDelete />
      </aside>
    </div>
  </>
}

function Builds({ workspace, onNavigate, onOpenBuild, onWorkspaceChange, onNotice }: Props) {
  const successes = workspace.builds.filter((build) => build.status === 'Succeeded').length
  return <><PageHeader eyebrow="WORKSPACE / BUILDS" title="Build history" description="SmartBuilder dispatches GitHub Actions and keeps this status in sync." action="Start a build" onAction={() => onNavigate('New build')} /><SummaryTiles items={[{ label: 'Builds', value: String(workspace.builds.length), note: 'Available build records', icon: Activity }, { label: 'Success rate', value: `${workspace.builds.length ? Math.round(successes / workspace.builds.length * 100) : 0}%`, note: 'Across current history', icon: ShieldCheck }, { label: 'Running now', value: String(workspace.builds.filter((b) => b.status === 'Running' || b.status === 'Queued').length), note: 'Refreshes automatically', icon: Clock3 }]} /><section className="workspace-panel"><div className="workspace-panel-heading"><div><h2>All builds <span className="section-count">{workspace.builds.length}</span></h2><p>Select a build to follow every GitHub Actions job and step here.</p></div></div>{workspace.builds.length > 0 ? <div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>PROJECT / BRANCH</th><th>PLATFORM / OUTPUT</th><th>STATUS</th><th>DURATION</th><th>STARTED</th><th /></tr></thead><tbody>{workspace.builds.map((build) => {
    const project = workspace.projects.find((item) => item.id === build.project_id)
    return <tr key={build.id}><td><div className="build-table-project"><ProjectRuntimeIcon runtime={project?.runtime} /><div><strong>{build.app}</strong><small><GitBranch size={12} />{build.branch} <GitCommitHorizontal size={12} />{build.commit}</small></div></div></td><td>{buildTargetLabel(build)}</td><td><State value={build.status} /></td><td>{build.duration}</td><td>{build.time}</td><td className="build-row-actions"><button className="text-button" onClick={() => onOpenBuild(build.id)}>View steps <ArrowRight size={13} /></button><DeleteBuildAction build={build} onWorkspaceChange={onWorkspaceChange} onNavigate={onNavigate} onNotice={onNotice} /></td></tr>
  })}</tbody></table></div> : <EmptyState icon={Activity} title="No builds yet" detail="Connect a project, then dispatch its first iOS or Android build." action="Start a build" onAction={() => onNavigate('New build')} />}</section></>
}

function elapsedTime(start?: string, end?: string) {
  if (!start) return '—'
  const milliseconds = Math.max(0, new Date(end ?? Date.now()).getTime() - new Date(start).getTime())
  const seconds = Math.round(milliseconds / 1000)
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`
}

function StepIcon({ step }: { step: BuildStep }) {
  if (step.status === 'in_progress') return <LoaderCircle className="auth-spinner" size={16} />
  if (step.conclusion === 'success') return <CheckCircle2 size={16} />
  if (step.conclusion === 'skipped') return <MinusCircle size={16} />
  if (step.status === 'completed') return <XCircle size={16} />
  return <Circle size={16} />
}

function stepClass(step: BuildStep) {
  if (step.conclusion === 'success') return 'step-success'
  if (step.conclusion === 'skipped') return 'step-skipped'
  if (step.status === 'completed') return 'step-failed'
  if (step.status === 'in_progress') return 'step-active'
  return ''
}

function visibleFlowSteps(steps: BuildStep[]) {
  return steps.filter((step) => step.status === 'in_progress' || (step.status === 'completed' && step.conclusion !== 'skipped'))
}

function flowStepRows(steps: BuildStep[]) {
  const visibleSteps = visibleFlowSteps(steps)
  return Array.from({ length: Math.ceil(visibleSteps.length / 4) }, (_, rowIndex) => visibleSteps.slice(rowIndex * 4, rowIndex * 4 + 4))
}

function buildJobsForPlatform(platform: string | undefined, jobs: BuildJob[]) {
  const selectedPlatform = platform?.trim().toLowerCase()
  if (selectedPlatform !== 'android' && selectedPlatform !== 'ios') return jobs

  const platformJobs = jobs.filter((job) => {
    const jobName = job.name.trim().toLowerCase()
    return selectedPlatform === 'android' ? /\bandroid\b/.test(jobName) : /\bios\b/.test(jobName)
  })

  // Keep the response usable for custom workflows whose job names do not include
  // the platform, while hiding the opposite platform in SmartBuilder workflows.
  return platformJobs.length > 0 ? platformJobs : jobs
}

function jobState(job: BuildJob) {
  if (job.status === 'in_progress') return 'Running'
  if (job.status !== 'completed') return 'Queued'
  if (job.conclusion === 'success') return 'Succeeded'
  if (job.conclusion === 'skipped') return 'Skipped'
  if (job.conclusion === 'cancelled') return 'Canceled'
  return 'Failed'
}

function JobStatusIcon({ job }: { job: BuildJob }) {
  if (job.conclusion === 'success') return <CheckCircle2 size={17} />
  if (job.conclusion === 'skipped') return <MinusCircle size={17} />
  if (job.status === 'completed') return <XCircle size={17} />
  return <LoaderCircle className={job.status === 'in_progress' ? 'auth-spinner' : ''} size={17} />
}

function BuildDetailsView({ workspace, selectedBuildID, onWorkspaceChange, onNavigate, onOpenBuild, onNotice }: Props) {
  const buildID = selectedBuildID ?? workspace.builds[0]?.id ?? null
  const [details, setDetails] = useState<BuildDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const [error, setError] = useState('')
  const [expandedStep, setExpandedStep] = useState<string | null>(null)
  const [stepLogs, setStepLogs] = useState<Record<string, string>>({})
  const [stepLogErrors, setStepLogErrors] = useState<Record<string, string>>({})
  const [loadingStep, setLoadingStep] = useState<string | null>(null)
  const [collapsedStepLog, setCollapsedStepLog] = useState<string | null>(null)
  const [copiedStepLog, setCopiedStepLog] = useState<string | null>(null)

  async function load(background = false) {
    if (!buildID) return
    if (background) setRefreshing(true)
    try {
      const result = await backend.buildDetails(buildID)
      setDetails(result.details); setError('')
      onWorkspaceChange({ ...workspace, builds: workspace.builds.map((build) => build.id === result.details.build.id ? result.details.build : build) })
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not load the build steps.')
    } finally {
      setLoading(false); setRefreshing(false)
    }
  }

  async function toggleStepLogs(jobID: number, step: BuildStep) {
    if (!buildID) return
    const key = `${jobID}-${step.number}`
    if (expandedStep === key) {
      setExpandedStep(null)
      setCollapsedStepLog(null)
      return
    }
    setExpandedStep(key)
    setCollapsedStepLog(null)
    if (Object.prototype.hasOwnProperty.call(stepLogs, key)) return
    setStepLogErrors((current) => ({ ...current, [key]: '' }))
    if (step.conclusion === 'skipped') {
      setStepLogs((current) => ({ ...current, [key]: 'This step was skipped, so GitHub did not create any console output.' }))
      return
    }
    if (step.status === 'in_progress') return
    if (step.status !== 'completed') {
      setStepLogs((current) => ({ ...current, [key]: 'This step has not started. Console output will become available after GitHub begins running it.' }))
      return
    }
    setLoadingStep(key)
    try {
      const result = await backend.buildStepLogs(buildID, jobID, step.number)
      setStepLogs((current) => ({ ...current, [key]: result.logs.content }))
    } catch (requestError) {
      setStepLogErrors((current) => ({
        ...current,
        [key]: requestError instanceof Error ? requestError.message : 'Could not load this step log.',
      }))
    } finally {
      setLoadingStep((current) => current === key ? null : current)
    }
  }

  async function copyStepLog(key: string, content: string) {
    if (!content) return
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content)
      } else {
        const textArea = document.createElement('textarea')
        textArea.value = content
        textArea.setAttribute('readonly', '')
        textArea.style.position = 'fixed'
        textArea.style.opacity = '0'
        document.body.appendChild(textArea)
        textArea.select()
        const copied = document.execCommand('copy')
        document.body.removeChild(textArea)
        if (!copied) throw new Error('The browser did not copy the log.')
      }
      setCopiedStepLog(key)
      window.setTimeout(() => setCopiedStepLog((current) => current === key ? null : current), 1600)
    } catch {
      onNotice('Could not copy the console output. Select the log text and copy it manually.')
    }
  }

  async function retryBuild() {
    if (!buildID || retrying) return
    setRetrying(true); setError('')
    try {
      const result = await backend.retryBuild(buildID)
      onWorkspaceChange(result.workspace)
      const retriedBuild = result.workspace.builds[0]
      if (retriedBuild) {
        onNotice('Build retry started with the same branch, platform, and output format.')
        onOpenBuild(retriedBuild.id)
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not retry this build.')
    } finally {
      setRetrying(false)
    }
  }

  async function cancelBuild() {
    if (!buildID || canceling) return
    setCanceling(true); setError('')
    try {
      const result = await backend.cancelBuild(buildID)
      onWorkspaceChange(result.workspace)
      const canceledBuild = result.workspace.builds.find((item) => item.id === buildID)
      if (canceledBuild) {
        setDetails((current) => current ? { ...current, build: canceledBuild } : current)
      }
      onNotice('Build canceled. GitHub Actions is stopping the active runner.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not cancel this build.')
    } finally {
      setCanceling(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    async function refresh() {
      if (!buildID) { setLoading(false); return }
      try {
        const result = await backend.buildDetails(buildID)
        if (!cancelled) {
          setDetails(result.details); setError(''); setLoading(false)
          if (result.details.build.status === 'Queued' || result.details.build.status === 'Running') timer = window.setTimeout(refresh, 4000)
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError instanceof Error ? requestError.message : 'Could not load the build steps.'); setLoading(false)
          timer = window.setTimeout(refresh, 4000)
        }
      }
    }
    refresh()
    return () => { cancelled = true; if (timer) window.clearTimeout(timer) }
  }, [buildID])

  useEffect(() => {
    setExpandedStep(null)
    setStepLogs({})
    setStepLogErrors({})
    setLoadingStep(null)
    setCollapsedStepLog(null)
    setCopiedStepLog(null)
  }, [buildID])

  if (!buildID) return <><PageHeader eyebrow="CI/CD / BUILD" title="Build details" description="Follow jobs and steps without leaving SmartBuilder." /><section className="workspace-panel"><EmptyState icon={Activity} title="No build selected" detail="Start a build, then its live steps will appear here." action="Start a build" onAction={() => onNavigate('New build')} /></section></>
  const build = details?.build ?? workspace.builds.find((item) => item.id === buildID)
  const platformJobs = details ? buildJobsForPlatform(build?.platform, details.jobs) : []
  return <div className="bd-page">
    <header className="bd-header">
      <button type="button" className="bd-back" onClick={() => onNavigate('Builds')}>
        <ArrowLeft size={14} />
        <span>Back to builds</span>
      </button>
      <div className="bd-title-row">
        <div className="bd-title-group">
          <h1>{build ? `${build.app} build` : 'Build details'}</h1>
          {build && <State value={build.status} />}
        </div>
        <div className="build-details-actions">
          {build?.status === 'Succeeded' && <button className="primary-button" onClick={() => onNavigate('Artifacts')}><FileArchive size={14} />View artifact</button>}
          {build?.status === 'Failed' && <button className="primary-button" onClick={retryBuild} disabled={retrying}>{retrying ? <LoaderCircle className="auth-spinner" size={14} /> : <RefreshCw size={14} />}{retrying ? 'Retrying…' : 'Retry build'}</button>}
          {(build?.status === 'Queued' || build?.status === 'Running') && <button className="secondary-button build-cancel-button" onClick={cancelBuild} disabled={canceling}>{canceling ? <LoaderCircle className="auth-spinner" size={14} /> : <XCircle size={14} />}{canceling ? 'Canceling…' : 'Cancel build'}</button>}
          {build && <DeleteBuildAction build={build} onWorkspaceChange={onWorkspaceChange} onNavigate={onNavigate} onNotice={onNotice} />}
          <button className="secondary-button" onClick={() => load(true)} disabled={refreshing}>{refreshing ? <LoaderCircle className="auth-spinner" size={14} /> : <RefreshCw size={14} />}Refresh</button>
          {build?.workflow_url && <a className="secondary-button" href={build.workflow_url} target="_blank" rel="noreferrer">Open GitHub <ExternalLink size={13} /></a>}
        </div>
      </div>
      {build && (
        <dl className="bd-meta-grid">
          <div className="bd-meta-item">
            <dt>Branch</dt>
            <dd><GitBranch size={13} /><span>{build.branch}</span></dd>
          </div>
          <div className="bd-meta-item">
            <dt>Commit</dt>
            <dd className="bd-mono"><GitCommitHorizontal size={13} /><span>{build.commit || 'pending'}</span></dd>
          </div>
          <div className="bd-meta-item">
            <dt>Target</dt>
            <dd><Smartphone size={13} /><span>{buildTargetLabel(build)}</span></dd>
          </div>
          <div className="bd-meta-item">
            <dt>Duration</dt>
            <dd className="bd-mono"><Clock3 size={13} /><span>{build.duration || '—'}</span></dd>
          </div>
          <div className="bd-meta-item">
            <dt>Started</dt>
            <dd><span>{build.time || 'Just now'}</span></dd>
          </div>
        </dl>
      )}
    </header>
    {error && <div className="build-details-error"><AlertTriangle size={16} /><span>{error}</span></div>}
    {loading ? <div className="build-jobs-loading"><span /><span /><span /></div> : details && platformJobs.length > 0 ? <div className="build-jobs">
      {platformJobs.map((job) => <article className="build-job" key={job.id}>
        <header>
          <div className="build-job-identity">
            <span className={`build-job-icon ${job.conclusion === 'success' ? 'job-success' : job.conclusion === 'skipped' ? 'job-skipped' : job.status === 'completed' ? 'job-failed' : 'job-active'}`}><JobStatusIcon job={job} /></span>
            <span><strong>{job.name}</strong><small>{visibleFlowSteps(job.steps).length} executed nodes · {elapsedTime(job.started_at, job.completed_at)}</small></span>
          </div>
          <div className="build-job-summary"><span><GitBranch size={13} />Execution flow</span><State value={jobState(job)} /></div>
        </header>
        <div className="build-flow-canvas build-star-canvas">
          {visibleFlowSteps(job.steps).length === 0 ? <div className="build-flow-empty"><Clock3 size={17} /><span>Waiting for the first workflow step to start…</span></div> : (() => {
            const steps = visibleFlowSteps(job.steps)
            const count = steps.length
            const radiusX = count <= 4 ? 32 : count <= 8 ? 38 : 41
            const radiusY = count <= 4 ? 31 : count <= 8 ? 36 : 39
            const coords = steps.map((_, index) => {
              const angle = (index / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2
              return { x: 50 + Math.cos(angle) * radiusX, y: 50 + Math.sin(angle) * radiusY }
            })
            const jobStatusClass = job.conclusion === 'success' ? 'job-success' : job.conclusion === 'skipped' ? 'job-skipped' : job.status === 'completed' ? 'job-failed' : 'job-active'
            return <div className="build-star-stage">
              <div className="build-star-scene">
                <svg className="build-star-rays" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  {coords.map((pt, index) => {
                    const next = coords[(index + 1) % count]
                    const step = steps[index]
                    return <g key={`${job.id}-ray-${step.number}`}>
                      <line className={`build-star-ray ${stepClass(step)}`} x1="50" y1="50" x2={pt.x} y2={pt.y} />
                      {count > 2 && <line className={`build-star-constellation ${stepClass(step)}`} x1={pt.x} y1={pt.y} x2={next.x} y2={next.y} />}
                    </g>
                  })}
                </svg>
                <div className={`build-star-core ${jobStatusClass}`} aria-hidden="true">
                  <span className="build-star-ring build-star-ring-outer" />
                  <span className="build-star-ring build-star-ring-inner" />
                  <span className="build-star-core-body">
                    <JobStatusIcon job={job} />
                    <strong>{job.name}</strong>
                    <small>{count} steps · {elapsedTime(job.started_at, job.completed_at)}</small>
                  </span>
                </div>
                {steps.map((step, index) => {
                  const key = `${job.id}-${step.number}`
                  const isExpanded = expandedStep === key
                  const status = step.status === 'in_progress' ? 'Running now' : step.conclusion ?? 'Waiting'
                  const pt = coords[index]
                  return <button
                    key={key}
                    type="button"
                    className={`build-flow-node build-star-node ${stepClass(step)} ${isExpanded ? 'node-expanded' : ''}`}
                    style={{ left: `${pt.x}%`, top: `${pt.y}%`, ['--star-delay' as string]: `${index * 0.18}s` }}
                    onClick={() => toggleStepLogs(job.id, step)}
                    aria-expanded={isExpanded}
                    aria-controls={`step-log-${key}`}
                  >
                    <span className="build-flow-node-head">
                      <span className="build-flow-node-icon"><StepIcon step={step} /></span>
                      <span className="build-flow-node-index">STEP {String(step.number).padStart(2, '0')}</span>
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                    <span className="build-flow-node-copy"><strong>{step.name}</strong></span>
                    <span className="build-flow-node-foot"><span>{status}</span><time>{elapsedTime(step.started_at, step.completed_at)}</time></span>
                  </button>
                })}
              </div>
            </div>
          })()}
          <div className="build-flow-logs">
            {job.steps.map((step) => {
              const key = `${job.id}-${step.number}`
              if (expandedStep !== key) return null
              const isLoadingLog = loadingStep === key
              const isCollapsed = collapsedStepLog === key
              const copyContent = stepLogs[key] || stepLogErrors[key] || ''
              return <div className={`build-step-log ${step.conclusion === 'failure' ? 'build-step-log-failed' : ''} ${isCollapsed ? 'build-step-log-collapsed' : ''}`} id={`step-log-${key}`} key={key}>
                <div className="build-step-log-heading">
                  <button type="button" className="build-step-log-toggle" onClick={() => setCollapsedStepLog(isCollapsed ? null : key)} aria-expanded={!isCollapsed} aria-controls={`step-log-content-${key}`}>
                    {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                    <Terminal size={14} />
                    <span>Console output <em>{step.name}</em></span>
                  </button>
                  <div className="build-step-log-actions">
                    <small>Step {step.number}</small>
                    <button type="button" className={`build-step-log-copy ${copiedStepLog === key ? 'is-copied' : ''}`} onClick={() => copyStepLog(key, copyContent)} disabled={!copyContent} aria-label={copiedStepLog === key ? 'Console output copied' : 'Copy console output'} title={copiedStepLog === key ? 'Copied' : 'Copy logs'}>
                      {copiedStepLog === key ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedStepLog === key ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
                <div id={`step-log-content-${key}`} hidden={isCollapsed}>
                  {step.status === 'in_progress' ? <div className="build-step-log-loading"><LoaderCircle className="auth-spinner" size={15} />This step is still running. GitHub will make its console output available when it completes.</div> : isLoadingLog ? <div className="build-step-log-loading"><LoaderCircle className="auth-spinner" size={15} />Loading logs…</div> : stepLogErrors[key] ? <div className="build-step-log-error"><AlertTriangle size={15} />{stepLogErrors[key]}</div> : <pre>{stepLogs[key] || 'GitHub returned no console output for this step.'}</pre>}
                </div>
              </div>
            })}
          </div>
        </div>
      </article>)}
    </div> : <section className="bd-waiting-card"><div className="build-waiting"><Clock3 size={22} /><strong>{build?.status === 'Failed' ? 'This build did not start' : 'Waiting for GitHub to assign a runner'}</strong><p>{build?.status === 'Failed' ? 'Review the build status above, then start another build after resolving the configuration issue.' : 'Jobs and steps will appear here automatically. You can keep this page open.'}</p></div></section>}
  </div>
}

function Workflows({ workspace, onNavigate }: Props) {
  const readyProjects = workspace.projects.filter((project) => project.cicd_ready)
  return <><PageHeader eyebrow="WORKSPACE / WORKFLOWS" title="GitHub workflows" description="One verified SmartBuilder workflow per connected repository." action="Connect project" onAction={() => onNavigate('New project')} /><SummaryTiles items={[{ label: 'Active workflows', value: String(readyProjects.length), note: 'Verified by GitHub', icon: GitBranch }, { label: 'Recorded builds', value: String(workspace.builds.length), note: 'Dispatched by SmartBuilder', icon: Activity }, { label: 'Projects', value: String(workspace.projects.length), note: 'In this workspace', icon: Check }]} /><section className="workspace-panel"><div className="workspace-panel-heading"><div><h2>Repository workflows</h2><p>Workflow definitions remain versioned in each repository.</p></div></div><div className="workspace-workflow-list">{readyProjects.map((project) => <article className="workspace-workflow-row" key={project.id}><div className="workspace-workflow-icon"><GitBranch size={17} /></div><div className="workspace-grow"><strong>{project.name}</strong><span>{project.repo}</span><small>.github/workflows/{project.workflow_file}</small></div><div className="workspace-workflow-runs"><strong>{workspace.builds.filter((build) => build.project_id === project.id).length} builds</strong><span>recorded</span></div><State value="Active" /><button className="text-button" onClick={() => onNavigate('New build')}>Run <ArrowRight size={13} /></button></article>)}{readyProjects.length === 0 && <EmptyState icon={GitBranch} title="No verified workflows" detail="Connect a repository to verify its SmartBuilder GitHub Actions workflow." action="Set up GitHub" onAction={() => onNavigate('New project')} />}</div></section></>
}

function Artifacts({ workspace, onNavigate, onWorkspaceChange, onNotice }: Props) {
  const [syncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState('')
  async function sync(showNotice = true) {
    setSyncing(true); setSyncError('')
    try {
      const result = await backend.syncArtifacts()
      onWorkspaceChange(result.workspace)
      if (showNotice) onNotice(result.workspace.artifacts.length ? 'Build artifacts refreshed.' : 'No downloadable packages were found yet.')
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'Could not refresh build artifacts.')
    } finally { setSyncing(false) }
  }
  useEffect(() => { void sync(false) }, [])
  return <>
    <PageHeader eyebrow="DELIVERY / ARTIFACTS" title="Artifacts" description="Your finished APK, AAB, and iOS packages live here." />
    <SummaryTiles items={[
      { label: 'Stored artifacts', value: String(workspace.artifacts.length), note: 'Across your projects', icon: FileArchive },
      { label: 'Ready', value: String(workspace.artifacts.filter((artifact) => artifact.status === 'Ready').length), note: 'Available to download', icon: Box },
      { label: 'Latest package', value: workspace.artifacts[0]?.age ?? '—', note: workspace.artifacts[0]?.name ?? 'No artifact yet', icon: Clock3 },
    ]} />
    <section className="workspace-panel">
      <div className="workspace-panel-heading artifact-panel-heading">
        <div><h2>Build packages</h2><p>Download the generated package directly or keep GitHub&apos;s complete ZIP archive.</p></div>
        <button className="secondary-button" onClick={() => sync()} disabled={syncing}>
          {syncing ? <LoaderCircle className="auth-spinner" size={14} /> : <RefreshCw size={14} />}
          {syncing ? 'Refreshing…' : 'Refresh artifacts'}
        </button>
      </div>
      {syncError && <div className="build-details-error"><AlertTriangle size={16} /><span>{syncError}</span></div>}
      {workspace.artifacts.length > 0 ? (
        <div className="workspace-table-wrap">
          <table className="workspace-table">
            <thead><tr><th>ARTIFACT</th><th>PROJECT</th><th>FORMAT</th><th>SIZE</th><th>CREATED</th><th>STATUS</th><th /></tr></thead>
            <tbody>{workspace.artifacts.map((item) => (
              <tr key={item.id}>
                <td><strong>{item.name}</strong><small>Package and archive downloads</small></td>
                <td>{item.repository ?? '—'}</td><td>{item.kind}</td><td>{item.size}</td><td>{item.age}</td><td><State value={item.status} /></td>
                <td>{item.status === 'Ready' && item.downloads?.length > 0 ? (
                  <div className="artifact-downloads">
                    {(item.kind === 'APK' || item.kind === 'iOS Simulator') && <button className="secondary-button artifact-preview-button" type="button" onClick={() => onNavigate('Previews')}><MonitorPlay size={14} />Preview</button>}
                    {item.downloads.map((download) => <a className={`secondary-button artifact-download${download.kind === 'ZIP' ? ' artifact-download-zip' : ''}`} href={download.url} key={download.kind}><Download size={14} />Download {download.kind}</a>)}
                  </div>
                ) : <span className="workspace-muted">Unavailable</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : syncing ? (
        <div className="artifact-syncing"><LoaderCircle className="auth-spinner" size={18} />Finding packages from your successful builds…</div>
      ) : (
        <EmptyState icon={FileArchive} title="No artifacts yet" detail="Successful packages will be collected here automatically. Refresh after the upload step completes." action="View projects" onAction={() => onNavigate('Projects')} />
      )}
    </section>
  </>
}

function PreviewStudio({ workspace, onNavigate, onWorkspaceChange, onNotice, isAdmin, isPageVisible = true }: Props) {
  const normalizedWorkspace = normalizeWorkspace(workspace)
  const artifacts = normalizedWorkspace.artifacts
  const previews = normalizedWorkspace.previews
  const runnableArtifacts = artifacts.filter((artifact) => artifact.status === 'Ready' && (artifact.kind === 'APK' || artifact.kind === 'iOS Simulator'))
  const [selectedArtifactID, setSelectedArtifactID] = useState(runnableArtifacts[0]?.id ?? '')
  const [selectedPreviewID, setSelectedPreviewID] = useState(previews[0]?.id ?? '')
  const [screenshotName, setScreenshotName] = useState('Screen 1')
  const [provisioning, setProvisioning] = useState(false)
  const [starting, setStarting] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [deletingPreviewID, setDeletingPreviewID] = useState('')
  const [previewPendingDelete, setPreviewPendingDelete] = useState<{ id: string; name: string } | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [capturing, setCapturing] = useState(false)
  const [error, setError] = useState('')
  const [hostStarting, setHostStarting] = useState(false)
  const [sessionLogs, setSessionLogs] = useState<PreviewSessionLogs>({ events: [], device: [] })
  const [logsError, setLogsError] = useState('')
  const [viewerReloadKey, setViewerReloadKey] = useState(0)
  const [viewerLoading, setViewerLoading] = useState(false)
  const [viewerZoom, setViewerZoom] = useState(1.25)
  const [activeLogTab, setActiveLogTab] = useState<'process' | 'device'>('process')
  const safeSessionLogs = normalizePreviewSessionLogs(sessionLogs)
  const activePreview = previews.find((preview) => preview.id === selectedPreviewID) ?? previews[0]
  const selectedArtifact = runnableArtifacts.find((artifact) => artifact.id === selectedArtifactID)
  const matchingScreenshotArtifact = selectedArtifact && artifacts.find((artifact) => artifact.status === 'Ready' && artifact.kind === 'iOS Screenshot' && artifact.project_id === selectedArtifact.project_id && artifact.build_id === selectedArtifact.build_id)
  const buildScreenshot = selectedArtifact?.downloads.find((download) => download.kind === 'Screenshot') ?? matchingScreenshotArtifact?.downloads.find((download) => download.kind === 'Screenshot')
  const previewPlatform = activePreview?.platform ?? (selectedArtifact?.kind === 'iOS Simulator' ? 'ios' : 'android')
  const apksimPreview = activePreview?.provider === 'apksim'
  const platformLabel = previewPlatform === 'ios' ? 'iOS' : 'Android'
  const packageLabel = previewPlatform === 'ios' ? 'iOS app' : 'APK'
  const deviceLabel = previewPlatform === 'ios' ? 'iPhone Simulator' : 'Android device'
  const providerLabel = apksimPreview ? 'APKSim preview' : previewPlatform === 'ios' ? 'macOS simulator host' : 'KVM emulator'
  const slotOwnerPreview = previews.find((preview) => preview.platform === previewPlatform && Boolean(preview.session_id))
  const slotOccupiedByOther = Boolean(slotOwnerPreview && activePreview && slotOwnerPreview.id !== activePreview.id)
  const previewStatus = (activePreview?.status ?? '').toLowerCase()
  const previewError = error || activePreview?.error || ''
  const hostUnavailable = !apksimPreview && previewPlatform === 'android' && /session does not exist|preview host|codespace|emulator returned (404|502|503|504)|could not reach (the )?emulator|connection refused/i.test(previewError)
  // APKSim creates the browser embed URL after the asynchronous APK upload.
  // Keep polling as soon as a session ID exists so the viewer appears without
  // asking the user to start the device a second time.
  const sessionActive = Boolean(activePreview?.session_id && (activePreview.embed_url || apksimPreview))
  const sessionRunning = previewStatus === 'running' && sessionActive
  const sessionPending = sessionActive && ['booting', 'waiting for android', 'waiting for ios', 'device ready', 'preparing app', 'downloading apk', 'uploading apk', 'downloading ios app', 'uploading ios app', 'installing app'].includes(previewStatus)
  const previewProgressDescription = slotOccupiedByOther
    ? `${slotOwnerPreview?.name} is currently using the ${deviceLabel}. Stop it before starting this preview.`
    : sessionRunning
    ? 'The app is installed and ready. Use the live device normally, then capture each important screen.'
    : previewStatus === 'failed'
      ? 'This device could not finish starting. Create a fresh session to try again.'
      : previewStatus === 'waiting for android' || previewStatus === 'waiting for ios' || previewStatus === 'booting'
        ? `The device is starting. SmartBuilder will wait for ${platformLabel} to be fully ready before touching the ${packageLabel}.`
        : previewStatus === 'device ready'
          ? `${platformLabel} is ready. SmartBuilder is preparing the application package.`
          : previewStatus === 'downloading apk' || previewStatus === 'downloading ios app' || previewStatus === 'preparing app'
            ? `${platformLabel} is ready. SmartBuilder is now downloading the ${packageLabel} from the completed build.`
            : previewStatus === 'uploading apk' || previewStatus === 'uploading ios app'
              ? `${platformLabel} is ready. SmartBuilder is transferring the ${packageLabel} to this device.`
              : previewStatus === 'installing app'
                ? `The ${packageLabel} has been transferred and is now being installed and launched.`
                : sessionActive
                  ? `${activePreview?.status}. SmartBuilder is preparing the live ${deviceLabel}.`
                  : `Start the device first; SmartBuilder will wait for ${platformLabel}, then transfer, install, and launch this ${packageLabel}.`

  function reconnectViewer() {
    if (!sessionActive) return
    setViewerLoading(true)
    setViewerReloadKey((current) => current + 1)
  }

  useEffect(() => {
    if (!selectedPreviewID && previews[0]) setSelectedPreviewID(previews[0].id)
  }, [previews, selectedPreviewID])

  useEffect(() => {
    if (!selectedArtifactID || !runnableArtifacts.some((artifact) => artifact.id === selectedArtifactID)) {
      setSelectedArtifactID(runnableArtifacts[0]?.id ?? '')
    }
  }, [runnableArtifacts, selectedArtifactID])

  useEffect(() => {
    setError('')
    setLogsError('')
    setSessionLogs({ events: [], device: [] })
  }, [activePreview?.id])

  useEffect(() => {
    if (!previewPendingDelete) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deletingPreviewID) setPreviewPendingDelete(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [previewPendingDelete, deletingPreviewID])

  useVisiblePolling(async () => {
    if (!activePreview?.id || !sessionActive) return
    try {
      const result = await backend.previewSession(activePreview.id)
      onWorkspaceChange(normalizeWorkspace(result.workspace))
      // A brief backend/emulator gateway error should not remain on screen after
      // the live session has recovered and a later status poll succeeds.
      setError('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : `Could not refresh the ${deviceLabel} status.`)
    }
  }, activePreview?.id && sessionActive ? (sessionPending ? 3000 : 8000) : null)

  useEffect(() => {
    if (!activePreview?.id || !sessionActive) {
      setSessionLogs({ events: [], device: [] })
      setLogsError('')
    }
  }, [activePreview?.id, sessionActive])

  useVisiblePolling(async () => {
    if (!activePreview?.id || !sessionActive) return
    try {
      const result = await backend.previewSessionLogs(activePreview.id)
      setSessionLogs(normalizePreviewSessionLogs(result.logs))
      setLogsError('')
    } catch (requestError) {
      setLogsError(requestError instanceof Error ? requestError.message : 'Could not load device logs.')
    }
  }, activePreview?.id && sessionActive ? 5000 : null)

  useVisiblePolling(async () => {
    if (!hostStarting) return
    try {
      const status = await backend.adminEmulatorHost()
      if (status.ready) {
        setHostStarting(false)
        setError('')
        onNotice('The Android preview host is ready. You can start the device now.')
      }
    } catch {
      // The Codespace and backend port can be briefly unreachable while waking.
      // Keep polling until the lifecycle endpoint reports that the host is ready.
    }
  }, hostStarting ? 5000 : null, { immediate: false })

  async function startPreviewHost() {
    if (apksimPreview) {
      setError('This preview uses APKSim. The Codespace preview host is not required.')
      return
    }
    setHostStarting(true)
    setError('')
    try {
      const status = await backend.startAdminEmulatorHost()
      if (status.ready) {
        setHostStarting(false)
        onNotice('The Android preview host is already ready. You can start the device now.')
        return
      }
      onNotice(status.message || 'The preview Codespace is waking. Emulator services will start automatically.')
    } catch (requestError) {
      setHostStarting(false)
      setError(requestError instanceof Error ? requestError.message : 'Could not start the Android preview host.')
    }
  }

  async function createPreview() {
    if (!selectedArtifactID) return
    setProvisioning(true); setError('')
    try {
      const result = await backend.createPreview(selectedArtifactID)
      const nextWorkspace = normalizeWorkspace(result.workspace)
      onWorkspaceChange(nextWorkspace)
      const created = nextWorkspace.previews.find((preview) => preview.artifact_id === selectedArtifactID)
      if (created) setSelectedPreviewID(created.id)
      const createdPlatform = created?.platform === 'ios' ? 'iOS' : 'Android'
      onNotice(`${createdPlatform} preview created. Start its device when you are ready to test.`)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not prepare the interactive preview.')
    } finally { setProvisioning(false) }
  }

  async function startDevice() {
    if (!activePreview) return
    if (slotOccupiedByOther) {
      setError(`${slotOwnerPreview?.name ?? 'Another preview'} is currently using the ${deviceLabel}. Stop that preview before starting this one.`)
      return
    }
    setStarting(true); setError('')
    try {
      const result = await backend.startPreviewSession(activePreview.id)
      onWorkspaceChange(normalizeWorkspace(result.workspace))
      setStarting(false)
      onNotice(`${platformLabel} is booting. SmartBuilder will wait until the device is ready before downloading and installing the ${packageLabel}. You can safely refresh this page.`)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : `Could not start the ${deviceLabel}.`)
    } finally { setStarting(false) }
  }

  async function stopDevice() {
    if (!activePreview) return
    setStopping(true); setError('')
    try {
      const result = await backend.stopPreviewSession(activePreview.id)
      onWorkspaceChange(normalizeWorkspace(result.workspace))
      onNotice(`${deviceLabel} stopped. Your saved screenshots remain available.`)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : `Could not stop the ${deviceLabel}.`)
    } finally { setStopping(false) }
  }

  function requestPreviewDelete(previewID: string, previewName: string) {
    setDeleteError('')
    setPreviewPendingDelete({ id: previewID, name: previewName })
  }

  async function deletePreview() {
    if (!previewPendingDelete) return
    const { id: previewID } = previewPendingDelete
    setDeletingPreviewID(previewID); setError(''); setDeleteError('')
    try {
      const result = await backend.deletePreview(previewID)
      const nextWorkspace = normalizeWorkspace(result.workspace)
      onWorkspaceChange(nextWorkspace)
      const remaining = nextWorkspace.previews
      setSelectedPreviewID(remaining[0]?.id ?? '')
      setPreviewPendingDelete(null)
      onNotice('Preview removed. Its emulator session and saved screenshots were cleaned up.')
    } catch (requestError) {
      setDeleteError(requestError instanceof Error ? requestError.message : 'Could not delete the preview.')
    } finally { setDeletingPreviewID('') }
  }

  async function restartDevice() {
    if (!activePreview) return
    setStarting(true); setError(''); setLogsError('')
    try {
      const stopped = await backend.stopPreviewSession(activePreview.id)
      onWorkspaceChange(normalizeWorkspace(stopped.workspace))
      const started = await backend.startPreviewSession(activePreview.id)
      onWorkspaceChange(normalizeWorkspace(started.workspace))
      onNotice(`A fresh ${deviceLabel} is booting. SmartBuilder will wait for ${platformLabel} before downloading and installing the ${packageLabel}, even if you refresh this page.`)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : `Could not restart the ${deviceLabel}.`)
    } finally { setStarting(false) }
  }

  async function captureScreenshot() {
    if (!activePreview || !sessionRunning) {
      setError('Start the device before capturing a screenshot.')
      return
    }
    setCapturing(true); setError('')
    try {
      const result = await backend.capturePreviewScreenshot(activePreview.id, {
        name: screenshotName.trim() || `Screen ${activePreview.screenshots.length + 1}`,
      })
      const nextWorkspace = normalizeWorkspace(result.workspace)
      onWorkspaceChange(nextWorkspace)
      const nextNumber = (nextWorkspace.previews.find((preview) => preview.id === activePreview.id)?.screenshots.length ?? activePreview.screenshots.length) + 1
      setScreenshotName(`Screen ${nextNumber}`)
      onNotice('Screenshot saved to this preview.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not capture this screen.')
    } finally { setCapturing(false) }
  }

  const previewSummaryItems = [
    { label: 'Device previews', value: String(previews.length), note: 'Android and iOS sessions', icon: MonitorPlay },
    { label: 'Captured screens', value: String(previews.reduce((total, preview) => total + preview.screenshots.length, 0)), note: 'Saved in this workspace', icon: Camera },
    { label: 'Preview-ready builds', value: String(runnableArtifacts.length), note: 'APK and iOS Simulator apps', icon: Smartphone },
  ]

  return <>
    <PageHeader eyebrow="DELIVERY / PREVIEWS" title="App preview studio" description="Run the exact Android or iOS Simulator app you built on SmartBuilder's self-hosted devices and save a visual tour of every screen." />
    {error && !activePreview && <div className="build-details-error preview-page-error" role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}

    {runnableArtifacts.length === 0 && previews.length === 0 ? <><SummaryTiles items={previewSummaryItems} /><section className="workspace-panel"><EmptyState icon={MonitorPlay} title="No preview-ready package yet" detail="Build an Android APK or an iOS Simulator app first. AAB and IPA store packages cannot run as interactive previews." action="View artifacts" onAction={() => onNavigate('Artifacts')} /></section></> : <>
      <div className="preview-studio-layout">
      <aside className="preview-sidebar">
        <SummaryTiles items={previewSummaryItems} />
        <div className="workspace-panel preview-library">
          <div className="workspace-panel-heading"><div><h2>Preview builds</h2><p>Create one reusable preview for each package.</p></div></div>
          {runnableArtifacts.length > 0 && <div className="preview-create-form"><label>Runnable artifact<select value={selectedArtifactID} onChange={(event) => setSelectedArtifactID(event.target.value)}>{runnableArtifacts.map((artifact) => <option value={artifact.id} key={artifact.id}>{artifact.name} · {artifact.kind}</option>)}</select></label><button className="primary-button" type="button" onClick={createPreview} disabled={provisioning || !selectedArtifactID}>{provisioning ? <LoaderCircle className="auth-spinner" size={15} /> : <Plus size={15} />}{provisioning ? 'Preparing…' : 'Create preview'}</button></div>}
          <div className="preview-list">{previews.map((preview) => {
            const failed = (preview.status ?? '').toLowerCase() === 'failed'
            const canDelete = failed || !(preview.session_id && preview.embed_url)
            return <div className={`preview-list-item ${activePreview?.id === preview.id ? 'preview-list-item-active' : ''} ${failed ? 'preview-list-item-failed' : ''}`} key={preview.id}>
              <button type="button" className="preview-list-select" onClick={() => setSelectedPreviewID(preview.id)} title={preview.error || undefined}>
                <span className="preview-list-icon"><Smartphone size={17} /></span>
                <span><strong>{preview.name}</strong><small><span className={`preview-list-status ${failed ? 'preview-list-status-failed' : ''}`}>{preview.status}</span> · {preview.screenshots.length} screens</small></span>
                <ChevronRight size={15} />
              </button>
              {canDelete && <button type="button" className="preview-list-delete" onClick={() => requestPreviewDelete(preview.id, preview.name)} disabled={deletingPreviewID === preview.id} aria-label={`Delete ${preview.name}`} title="Delete preview">{deletingPreviewID === preview.id ? <LoaderCircle className="auth-spinner" size={15} /> : <Trash2 size={15} />}</button>}
            </div>
          })}</div>
          <div className="preview-help"><ShieldCheck size={15} /><p>Devices run only when requested and stop automatically after the session TTL. Screenshots remain private to this workspace.</p></div>
        </div>
      </aside>

      <section className="preview-stage-panel">
        {activePreview ? <>
          <div className="preview-stage-split">
            <div className={`preview-device-canvas ${sessionActive ? '' : 'preview-device-canvas-fallback'}`}>
              {sessionActive && activePreview.embed_url ? <div className="preview-device-live">
                <div className="preview-device-toolbar">
                  <div className="preview-device-identity">
                    <span className={`preview-device-state ${previewStatus === 'failed' ? 'preview-device-state-failed' : sessionRunning ? 'preview-device-state-live' : 'preview-device-state-pending'}`} />
                    <span><strong>{activePreview.name}</strong><small>{activePreview.status}{activePreview.session_expires_at ? ` · Expires ${new Date(activePreview.session_expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</small></span>
                  </div>
                  <div className="preview-device-toolbar-actions">
                    <div className="preview-device-zoom" role="group" aria-label="Device zoom">
                      <button type="button" onClick={() => setViewerZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))} disabled={viewerZoom <= 1} aria-label="Zoom out">−</button>
                      <button type="button" className="preview-device-zoom-reset" onClick={() => setViewerZoom(1)} title="Reset zoom">{Math.round(viewerZoom * 100)}%</button>
                      <button type="button" onClick={() => setViewerZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))} disabled={viewerZoom >= 2} aria-label="Zoom in">+</button>
                    </div>
                    <button type="button" className="preview-device-reconnect" onClick={reconnectViewer} disabled={viewerLoading} title="Reconnect the live display without restarting Android">{viewerLoading ? <LoaderCircle className="auth-spinner" size={14} /> : <RefreshCw size={14} />}<span>{viewerLoading ? 'Connecting…' : 'Reconnect'}</span></button>
                    <a className="preview-device-open" href={liveDeviceURL(activePreview.embed_url)} target="_blank" rel="noreferrer" title="Open full screen"><ExternalLink size={14} /><span>Full screen</span></a>
                    {previewStatus === 'failed' && <button type="button" className="primary-button preview-toolbar-btn" onClick={restartDevice} disabled={starting || stopping}>{starting ? <LoaderCircle className="auth-spinner" size={13} /> : <RefreshCw size={13} />}{starting ? 'Restarting…' : 'Restart'}</button>}
                    <button type="button" className="secondary-button preview-stop-button preview-toolbar-btn" onClick={stopDevice} disabled={stopping || starting}>{stopping ? <LoaderCircle className="auth-spinner" size={13} /> : <XCircle size={13} />}<span>{stopping ? 'Stopping…' : 'Stop'}</span></button>
                  </div>
                </div>
                <div className="preview-device-viewport">
                  <LiveDeviceFrame title={`${activePreview.name} live ${deviceLabel}`} src={activePreview.embed_url} reloadKey={viewerReloadKey} zoom={viewerZoom} onLoad={() => setViewerLoading(false)} onError={() => { setViewerLoading(false); setError(`Could not connect to the live ${deviceLabel} display. Reconnect the display or restart the device.`) }} />
                  {viewerLoading && <div className="preview-device-reconnecting" role="status"><LoaderCircle className="auth-spinner" size={18} /><span>Reconnecting to the running {deviceLabel}…</span></div>}
                </div>
              </div> : <div className="preview-device-fallback"><span className="preview-device-fallback-icon"><MonitorPlay size={24} /></span><span className="preview-platform-pill">{providerLabel}</span><h3>{slotOccupiedByOther ? `${deviceLabel} is in use` : sessionActive ? 'Preparing preview device' : 'Device is currently stopped'}</h3><p>{slotOccupiedByOther ? `${slotOwnerPreview?.name} owns the available ${platformLabel} simulator slot. Stop that device before starting this preview.` : sessionActive ? `The ${providerLabel} is preparing the ${packageLabel}. The live screen will appear automatically when it is ready.` : `Start the ${deviceLabel}. Its screen will appear first, then SmartBuilder will transfer, install, and launch the ${packageLabel}.`}</p><button type="button" className="primary-button" onClick={startDevice} disabled={starting || sessionActive || slotOccupiedByOther} title={slotOccupiedByOther ? `${slotOwnerPreview?.name} is using the ${deviceLabel}` : undefined}>{starting || sessionActive ? <LoaderCircle className="auth-spinner" size={15} /> : <Play size={15} />}{starting ? 'Starting device…' : sessionActive ? 'Preparing device…' : slotOccupiedByOther ? 'Device in use' : `Start ${deviceLabel}`}</button><small>{slotOccupiedByOther ? 'Select the active preview to stop its device.' : apksimPreview ? 'APKSim runs remotely and does not use the Codespace preview host.' : 'The simulator consumes host resources only while this session is active.'}</small></div>}
            </div>
            <section className="preview-log-panel" aria-label={`${platformLabel} device logs`}>
              <div className="preview-log-heading"><div><span className="preview-log-icon"><Terminal size={16} /></span><span><strong>Device logs</strong><small>{platformLabel} lifecycle & output</small></span></div>{sessionActive && <span className="preview-log-live"><i />Live</span>}</div>
              <div className="preview-log-tabs" role="tablist" aria-label="Log view">
                <button type="button" role="tab" aria-selected={activeLogTab === 'process'} className={`preview-log-tab ${activeLogTab === 'process' ? 'preview-log-tab-active' : ''}`} onClick={() => setActiveLogTab('process')}>
                  <span>Installation process</span>
                  <span className="preview-log-tab-count">{safeSessionLogs.events.length}</span>
                </button>
                <button type="button" role="tab" aria-selected={activeLogTab === 'device'} className={`preview-log-tab ${activeLogTab === 'device' ? 'preview-log-tab-active' : ''}`} onClick={() => setActiveLogTab('device')}>
                  <span>{previewPlatform === 'ios' ? 'iOS system log' : 'Android logcat'}</span>
                  <span className="preview-log-tab-count">{safeSessionLogs.device.length}</span>
                </button>
              </div>
              <div className="preview-log-tabpanel" role="tabpanel">
                {activeLogTab === 'process' ? <div className="preview-process-log" aria-live="polite"><div className="preview-log-scroll">{safeSessionLogs.events.length > 0 ? safeSessionLogs.events.map((entry, index) => <div className={`preview-process-event preview-process-event-${entry.level}`} key={`${entry.timestamp}-${entry.source}-${index}`}><time>{new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time><span>{entry.source}</span><p>{entry.message}</p></div>) : <div className="preview-log-empty"><Clock3 size={15} /><span>{sessionActive ? 'Waiting for the first emulator event…' : 'Start the device to see its boot and installation process.'}</span></div>}</div></div> : <div className="preview-device-log"><div className="preview-log-terminal">{safeSessionLogs.device.length > 0 ? safeSessionLogs.device.map((line, index) => <code key={`${index}-${line.slice(0, 32)}`}>{line}</code>) : <div className="preview-log-empty"><Terminal size={15} /><span>{safeSessionLogs.device_error || (sessionActive ? `Waiting for ${platformLabel} log output…` : `${platformLabel} output will appear here after the device starts.`)}</span></div>}</div></div>}
              </div>
              {logsError && <div className="preview-log-warning"><AlertTriangle size={14} /><span>{logsError}</span></div>}
            </section>
          </div>
          {sessionRunning && !apksimPreview && <div className="preview-capture-bar"><label>Screenshot name<input value={screenshotName} maxLength={80} onChange={(event) => setScreenshotName(event.target.value)} placeholder="e.g. Sign in" /></label><button type="button" className="secondary-button" onClick={captureScreenshot} disabled={capturing}>{capturing ? <LoaderCircle className="auth-spinner" size={14} /> : <Camera size={14} />}{capturing ? 'Capturing…' : 'Capture screen'}</button></div>}
          {previewError && <div className="build-details-error preview-error" role="alert"><AlertTriangle size={16} /><span>{previewError}</span>{isAdmin && hostUnavailable && <button type="button" className="preview-host-recovery" onClick={() => void startPreviewHost()} disabled={hostStarting}>{hostStarting ? <LoaderCircle className="auth-spinner" size={14} /> : <CloudCog size={14} />}{hostStarting ? 'Starting preview host…' : 'Start preview host'}</button>}</div>}
          <div className="preview-gallery-heading"><div><h3>Screen gallery</h3><p>Navigate to every important page and capture it here.</p></div><span>{activePreview.screenshots.length} / 12</span></div>
          {(buildScreenshot || activePreview.screenshots.length > 0) ? <div className="preview-gallery">{buildScreenshot && <figure><a href={buildScreenshot.url} target="_blank" rel="noreferrer"><img src={buildScreenshot.url} alt="iOS app launch screenshot from the build" loading="lazy" /></a><figcaption><strong>Build launch screen</strong><small>Captured during the macOS build</small></figcaption></figure>}{activePreview.screenshots.map((screenshot) => <figure key={screenshot.id}><a href={screenshot.url} target="_blank" rel="noreferrer"><img src={screenshot.url} alt={`${screenshot.name} app screenshot`} loading="lazy" /></a><figcaption><strong>{screenshot.name}</strong><small>{new Date(screenshot.created_at).toLocaleString()}</small></figcaption></figure>)}</div> : <div className="preview-gallery-empty"><Camera size={20} /><strong>No screenshots yet</strong><p>Start the device, open a screen, name it, and choose Capture screen.</p></div>}
        </> : buildScreenshot ? <div className="preview-stage-empty preview-build-screenshot"><div className="preview-build-screenshot-heading"><MonitorPlay size={22} /><span><strong>Build screenshot</strong><small>Static launch screen from the temporary macOS build runner</small></span></div><img src={buildScreenshot.url} alt="iOS app launch screenshot" /><p>This screenshot is available without a persistent Mac preview host. Create a preview and start a device for an interactive session.</p></div> : <div className="preview-stage-empty"><MonitorPlay size={24} /><strong>Select or create a preview</strong><p>Your interactive phone and captured screens will appear here.</p></div>}
      </section>
    </div></>}
    {previewPendingDelete && <div className="preview-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !deletingPreviewID) setPreviewPendingDelete(null) }}>
      <section className="preview-delete-modal" role="dialog" aria-modal="true" aria-labelledby="preview-delete-title" aria-describedby="preview-delete-description">
        <span className="preview-delete-modal-icon"><Trash2 size={21} /></span>
        <div className="preview-delete-modal-copy">
          <span className="preview-delete-modal-eyebrow">Remove stale preview</span>
          <h2 id="preview-delete-title">Delete this preview?</h2>
          <p id="preview-delete-description"><strong>{previewPendingDelete.name}</strong> will be permanently removed along with its saved screenshots and failed session record.</p>
        </div>
        {deleteError && <div className="preview-delete-modal-error" role="alert"><AlertTriangle size={15} /><span>{deleteError}</span></div>}
        <div className="preview-delete-modal-actions">
          <button type="button" className="secondary-button" onClick={() => setPreviewPendingDelete(null)} disabled={Boolean(deletingPreviewID)}>Cancel</button>
          <button type="button" className="preview-delete-confirm" onClick={() => void deletePreview()} disabled={Boolean(deletingPreviewID)}>{deletingPreviewID ? <LoaderCircle className="auth-spinner" size={15} /> : <Trash2 size={15} />}{deletingPreviewID ? 'Deleting…' : 'Delete preview'}</button>
        </div>
      </section>
    </div>}
  </>
}

function Deployments({ workspace, onNavigate }: Props) {
  return <><PageHeader eyebrow="DELIVERY / DEPLOYMENTS" title="Deployments" description="Track releases from build to store availability." action="New deployment" onAction={() => onNavigate('New deployment')} /><SummaryTiles items={[{ label: 'Live releases', value: String(workspace.deployments.filter((d) => d.status === 'Live').length), note: 'Across app stores', icon: ExternalLink }, { label: 'In progress', value: String(workspace.deployments.filter((d) => d.status === 'Processing').length), note: 'Store processing', icon: Activity }, { label: 'Projects', value: String(workspace.projects.length), note: 'Available release sources', icon: Smartphone }]} /><section className="workspace-panel">{workspace.deployments.length > 0 ? <div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>PROJECT / VERSION</th><th>DESTINATION</th><th>STATUS</th><th>UPDATED</th><th /></tr></thead><tbody>{workspace.deployments.map((item) => <tr key={item.id}><td><strong>{item.project}</strong><small>Version {item.version}</small></td><td>{item.target}</td><td><State value={item.status} /></td><td>{item.date}</td><td><button className="text-button" onClick={() => onNavigate('Release details')}>View release <ArrowRight size={13} /></button></td></tr>)}</tbody></table></div> : <EmptyState icon={ExternalLink} title="No deployments yet" detail="Deployments created from your project artifacts will appear here." action="View artifacts" onAction={() => onNavigate('Artifacts')} />}</section></>
}

function ProjectSetupForm({ onNavigate, onWorkspaceChange, onNotice }: Props) {
  const [integration, setIntegration] = useState<GitHubIntegration | null>(null)
  const [repositories, setRepositories] = useState<GitHubRepository[]>([])
  const [loadingIntegration, setLoadingIntegration] = useState(true)
  const [loadingRepositories, setLoadingRepositories] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [pending, setPending] = useState(false)
  const [projectName, setProjectName] = useState('')
  const [projectNameTouched, setProjectNameTouched] = useState(false)
  const [selectedRepository, setSelectedRepository] = useState('')
  const [runtime, setRuntime] = useState('Flutter')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function loadGitHub() {
      try {
        const result = await backend.githubIntegration()
        if (cancelled) return
        setIntegration(result.integration)
        if (result.integration.connected) {
          setLoadingRepositories(true)
          const repositoryResult = await backend.githubRepositories()
          if (!cancelled) setRepositories(repositoryResult.repositories)
        }
        const githubResult = new URLSearchParams(window.location.search).get('github')
        if (githubResult === 'connected') onNotice('GitHub account connected. Choose a repository.')
        if (githubResult === 'connection-failed') setError('GitHub did not complete the connection. Please try again.')
        if (githubResult) window.history.replaceState({}, '', '/?page=new-project')
      } catch (requestError) {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : 'Could not load GitHub setup.')
      } finally {
        if (!cancelled) { setLoadingIntegration(false); setLoadingRepositories(false) }
      }
    }
    loadGitHub()
    return () => { cancelled = true }
  }, [])

  async function connectGitHub() {
    setConnecting(true); setError('')
    try {
      const result = await backend.startGitHubOAuth()
      window.location.assign(result.authorize_url)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not start GitHub authorization.')
      setConnecting(false)
    }
  }

  async function disconnectGitHub() {
    setDisconnecting(true); setError('')
    try {
      await backend.disconnectGitHub()
      const result = await backend.githubIntegration()
      setIntegration(result.integration); setRepositories([]); setSelectedRepository('')
      onNotice('GitHub account disconnected from SmartBuilder.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not disconnect GitHub.')
    } finally { setDisconnecting(false) }
  }

  async function refreshRepositories() {
    setLoadingRepositories(true); setError('')
    try {
      const result = await backend.githubRepositories()
      setRepositories(result.repositories)
      if (result.repositories.length === 0) setError('No repositories are available yet. Check the GitHub App installation and try again.')
      else onNotice(`${result.repositories.length} GitHub ${result.repositories.length === 1 ? 'repository' : 'repositories'} available.`)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not refresh GitHub repositories.')
    } finally { setLoadingRepositories(false) }
  }

  function chooseRepository(fullName: string) {
    setSelectedRepository(fullName)
    if (!projectNameTouched) {
      const repository = repositories.find((item) => item.full_name === fullName)
      setProjectName(repository?.name.replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) ?? '')
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError('')
    const data = new FormData(event.currentTarget)
    try {
      const result = await backend.addProject({ name: String(data.get('name')), repo: selectedRepository, platform: String(data.get('platform')), runtime: String(data.get('runtime')), toolchain: toolchainFromForm(data), auto_setup: true })
      onWorkspaceChange(result.workspace)
      onNotice('SmartBuilder configured the repository. CI/CD is ready.')
      onNavigate('Projects')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'GitHub could not verify this repository.')
    } finally { setPending(false) }
  }

  const connected = integration?.connected ?? false
  return <><PageHeader eyebrow="CI/CD / GITHUB" title="Connect a mobile project" description="Choose a repository and SmartBuilder will configure its CI/CD files automatically." /><div className="setup-layout"><section className="workspace-panel setup-checklist"><div className="workspace-panel-heading"><div><h2>Automatic setup</h2><p>GitHub remains the build runner; SmartBuilder handles the repository setup.</p></div></div><div className="setup-steps">
    <article className="setup-step"><span className="setup-step-number">1</span><div><strong>Connect your GitHub account</strong><p>Authorize SmartBuilder to show repositories where its GitHub App is installed.</p>{connected && integration?.account ? <div className="github-account"><span className="github-avatar">{integration.account.avatar_url ? <img src={integration.account.avatar_url} alt="" /> : <GitBranch size={16} />}</span><span><strong>@{integration.account.login}</strong><small>Connected securely</small></span><button type="button" onClick={disconnectGitHub} disabled={disconnecting}>{disconnecting ? 'Disconnecting…' : 'Disconnect'}</button></div> : <button type="button" className="secondary-button setup-action" onClick={connectGitHub} disabled={connecting || loadingIntegration || !integration?.oauth_configured}>{connecting ? <LoaderCircle className="auth-spinner" size={14} /> : <GitBranch size={14} />} {connecting ? 'Opening GitHub…' : 'Connect GitHub'}</button>}{!loadingIntegration && integration && !integration.oauth_configured && <span className="setup-note">GitHub user authorization must be configured by the SmartBuilder administrator.</span>}</div></article>
    <article className="setup-step"><span className="setup-step-number">2</span><div><strong>Install the SmartBuilder GitHub App</strong><p>Grant access only to the repositories you want SmartBuilder to build.</p>{integration?.install_url ? <a className="secondary-button setup-action" href={integration.install_url} target="_blank" rel="noreferrer">Install or configure app <ExternalLink size={13} /></a> : <span className="setup-note">{integration?.configured ? 'Ask your administrator for the GitHub App installation URL.' : 'Server configuration is required before repositories can connect.'}</span>}</div></article>
    <article className="setup-step"><span className="setup-step-number">3</span><div><strong>Let SmartBuilder configure the repository</strong><p>One click adds the GitHub Actions workflow and runtime-specific build scripts required for the selected platform. Existing files are preserved.</p><span className="setup-note">Automatic setup supports Flutter and standard React Native repositories.</span></div></article>
  </div></section><section className="workspace-panel settings-panel setup-form-panel"><h2>Set up repository</h2><p>Choose a repository and SmartBuilder will commit the missing CI/CD files to its default branch, verify them, and connect the project.</p>{!loadingIntegration && integration && !integration.configured && <div className="setup-warning"><AlertTriangle size={16} /><span><strong>GitHub App is not configured</strong>Set the GitHub App ID, private key, and installation URL on the backend.</span></div>}{connected && !loadingRepositories && repositories.length === 0 && <div className="setup-warning"><AlertTriangle size={16} /><span><strong>No installed repositories found</strong>Install or configure the SmartBuilder GitHub App for at least one repository, then refresh the list.</span><button type="button" onClick={refreshRepositories}>Refresh</button></div>}<form className="auth-form" onSubmit={submit}><label className="settings-field">Project name<input name="name" required placeholder="Mobile app" value={projectName} onChange={(event) => { setProjectName(event.target.value); setProjectNameTouched(true) }} /></label><label className="settings-field">GitHub repository<select name="repo" required value={selectedRepository} onChange={(event) => chooseRepository(event.target.value)} disabled={!connected || loadingRepositories}><option value="">{loadingRepositories ? 'Loading repositories…' : connected ? 'Choose a repository' : 'Connect GitHub first'}</option>{repositories.map((repository) => <option key={repository.full_name} value={repository.full_name}>{repository.full_name}{repository.private ? ' · Private' : ''}</option>)}</select></label>{connected && repositories.length > 0 && <button type="button" className="repository-refresh" onClick={refreshRepositories} disabled={loadingRepositories}>Refresh repositories</button>}<label className="settings-field">Platform<select name="platform"><option>iOS · Android</option><option>iOS</option><option>Android</option></select></label><label className="settings-field">Runtime<select name="runtime" value={runtime} onChange={(event) => setRuntime(event.target.value)}><option>Flutter</option><option>React Native</option><option>Native · Swift</option><option>Native · Kotlin</option><option>Other</option></select></label><div className="toolchain-heading"><strong>Build versions</strong><span>These are saved per project and sent to GitHub Actions on every build.</span></div><ToolchainFields runtime={runtime} />{error && <p className="auth-message auth-message-error" role="alert">{error}</p>}<div className="settings-save-row"><button type="button" className="secondary-button" onClick={() => onNavigate('Projects')}>Cancel</button><button className="primary-button" disabled={pending || loadingIntegration || loadingRepositories || !integration?.configured || !connected || !selectedRepository}>{pending ? <LoaderCircle className="auth-spinner" size={15} /> : <Zap size={15} />}{pending ? 'Setting up repository…' : 'Set up & connect'}</button></div></form></section></div></>
}

function ActionForm({ active, workspace, selectedProjectID, onNavigate, onWorkspaceChange, onNotice }: Props) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const readyProjects = workspace.projects.filter((project) => project.cicd_ready)
  const initialProject = readyProjects.find((project) => project.id === selectedProjectID) ?? readyProjects[0]
  const [selectedBuildProjectID, setSelectedBuildProjectID] = useState(initialProject?.id ?? '')
  const selectedProject = readyProjects.find((project) => project.id === selectedBuildProjectID) ?? initialProject
  const [buildPlatform, setBuildPlatform] = useState(initialProject?.platform ?? 'iOS · Android')
  const [buildMode, setBuildMode] = useState<'release' | 'debug'>('release')
  const [publish, setPublish] = useState(active === 'New deployment')
  const [runnerMode, setRunnerMode] = useState<'user' | 'managed'>('user')
  const [googlePlayTrack, setGooglePlayTrack] = useState<string>(initialProject?.release?.google_play_track ?? 'internal')
  if (active === 'New build' && readyProjects.length === 0) return <><PageHeader eyebrow="CI/CD / BUILDS" title="Connect a project first" description="A build can only run after GitHub App access and the repository workflow are verified." /><section className="workspace-panel"><EmptyState icon={GitBranch} title="No CI/CD-ready projects" detail="Finish the GitHub setup flow, then return here to choose a branch and platform." action="Connect a project" onAction={() => onNavigate('New project')} /></section></>
  if (active === 'New deployment' && readyProjects.length === 0) return <><PageHeader eyebrow="DELIVERY / DEPLOYMENTS" title="Connect a project first" description="A deployment must be created from one of your CI/CD-ready projects." /><section className="workspace-panel"><EmptyState icon={Layers3} title="No projects available" detail="Connect and verify your repository before creating a deployment." action="Connect a project" onAction={() => onNavigate('New project')} /></section></>
  const androidReady = selectedProject?.release?.android_signing_configured && selectedProject?.release?.google_play_configured
  const iosReady = selectedProject?.release?.ios_signing_configured && selectedProject?.release?.app_store_configured
  const publishReady = (!buildPlatform.includes('Android') || androidReady) && (!buildPlatform.includes('iOS') || iosReady)
  const publishing = active === 'New deployment' || publish

  function chooseProject(projectID: string) {
    const project = readyProjects.find((item) => item.id === projectID)
    setSelectedBuildProjectID(projectID)
    if (project) {
      setBuildPlatform(project.platform)
      setGooglePlayTrack(project.release?.google_play_track ?? 'internal')
    }
    setPublish(active === 'New deployment')
    setBuildMode('release')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError('')
    const data = new FormData(event.currentTarget)
    try {
      let result: { workspace: Workspace }
      if (active === 'New build' || active === 'New deployment') result = await backend.startBuild({
        project_id: String(data.get('project_id')),
        branch: String(data.get('branch') || 'main'),
        platform: String(data.get('platform')),
        android_artifact: String(data.get('android_artifact') || ''),
        build_mode: active === 'New deployment' ? 'release' : String(data.get('build_mode') || buildMode) as 'release' | 'debug',
        publish: publishing,
        google_play_track: String(data.get('google_play_track') || googlePlayTrack),
        runner_mode: active === 'New deployment' ? 'user' : runnerMode,
      })
      else if (active === 'New workflow') result = await backend.addWorkflow({ name: String(data.get('name')), detail: String(data.get('detail')), trigger: String(data.get('trigger')) })
      else result = await backend.inviteMember({ name: String(data.get('name')), email: String(data.get('email')), role: String(data.get('role')) })
      onWorkspaceChange(result.workspace)
      const destination = active === 'New build' ? 'Builds' : active === 'New workflow' ? 'Workflows' : active === 'New deployment' ? 'Deployments' : 'Members'
      onNotice(active === 'New deployment' ? 'Store release build queued in GitHub Actions.' : active === 'New build' ? publishing ? 'Signed build and store upload queued.' : 'Build-only job queued. The package will be available in Artifacts.' : `${active.replace('New ', '')} saved successfully.`); onNavigate(destination)
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Request failed.') } finally { setPending(false) }
  }
  const title = active === 'New build' ? 'Start a build' : active === 'New workflow' ? 'Create a workflow' : active === 'New deployment' ? 'Create a deployment' : 'Invite a member'
  return <><PageHeader eyebrow="WORKSPACE / CREATE" title={title} description="Complete the details below. This action is saved to your workspace." /><section className="workspace-panel settings-panel"><form className="auth-form" onSubmit={submit}>
    {(active === 'New build' || active === 'New deployment') && <><div className="build-flow-note"><GitBranch size={16} /><span><strong>Runs on GitHub Actions</strong>{active === 'New deployment' ? 'SmartBuilder will build, sign, and upload the package to the selected store.' : 'Choose build only to keep the package in SmartBuilder, or publish it to the configured app store after it succeeds.'}</span></div><label className="settings-field">Project<select name="project_id" required value={selectedBuildProjectID} onChange={(event) => chooseProject(event.target.value)}>{readyProjects.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.repo}</option>)}</select></label><label className="settings-field">Branch or tag<input name="branch" defaultValue="main" required /></label><label className="settings-field">Platform<select name="platform" value={buildPlatform} onChange={(event) => { setBuildPlatform(event.target.value); setPublish(active === 'New deployment'); if (active === 'New deployment') setBuildMode('release') }}><option>iOS · Android</option><option>iOS</option><option>Android</option></select></label>{active === 'New build' && <fieldset className="build-mode-field"><legend>Build mode</legend><div className="build-mode-options"><label className={buildMode === 'release' ? 'build-mode-option build-mode-option-selected' : 'build-mode-option'}><input type="radio" name="build_mode" value="release" checked={buildMode === 'release'} onChange={() => setBuildMode('release')} /><span><strong>Release</strong><small>Optimized package for distribution and store publishing.</small></span></label><label className={buildMode === 'debug' ? 'build-mode-option build-mode-option-selected' : 'build-mode-option'}><input type="radio" name="build_mode" value="debug" checked={buildMode === 'debug'} onChange={() => { setBuildMode('debug'); setPublish(false) }} /><span><strong>Debug</strong><small>Development build for testing and inspection.</small></span></label></div></fieldset>}{buildPlatform.includes('Android') && <label className="settings-field">Android output<select name="android_artifact" defaultValue="aab"><option value="aab">AAB · Play Store package</option>{active !== 'New deployment' && <option value="apk">APK · Direct install and testing</option>}<option value="both">APK + AAB · Both formats</option></select><small>{publishing ? 'Google Play publishing uses the AAB file.' : 'Build-only packages are saved in Artifacts for download.'}</small></label>}{active === 'New build' && <label className="settings-field">Build runner<select value={runnerMode} onChange={(event) => { const nextMode = event.target.value as 'user' | 'managed'; setRunnerMode(nextMode) }}><option value="user">My GitHub Actions · Uses your GitHub repo minutes</option><option value="managed">SmartBuilder runner · Uses SmartBuilder&apos;s GitHub account</option></select><small>{runnerMode === 'managed' ? 'Runs on SmartBuilder\'s central GitHub Actions runner with isolated per-project signing & store secrets.' : 'Runs directly inside your connected GitHub repository.'}</small></label>}{active === 'New build' && <label className="settings-field">After a successful build<select value={publish ? 'publish' : 'build_only'} onChange={(event) => { const nextPublishing = event.target.value === 'publish'; setPublish(nextPublishing); if (nextPublishing) setBuildMode('release') }}><option value="build_only">Build only · Do not publish</option><option value="publish" disabled={!publishReady}>Build and publish to {buildPlatform.includes('Android') && buildPlatform.includes('iOS') ? 'Google Play and App Store Connect' : buildPlatform.includes('Android') ? 'Google Play' : 'App Store Connect'}</option></select><small>{publish ? 'The signed package will be uploaded to the selected store.' : 'The package will stay in SmartBuilder Artifacts and can be downloaded manually.'}</small></label>}{publishing && buildPlatform.includes('Android') && <label className="settings-field">Google Play track<select name="google_play_track" value={googlePlayTrack} onChange={(event) => setGooglePlayTrack(event.target.value)}><option value="internal">Internal testing</option><option value="alpha">Closed testing · Alpha</option><option value="beta">Open testing · Beta</option><option value="production">Production</option></select></label>}{publishing && !publishReady && <div className="setup-warning"><AlertTriangle size={16} /><span><strong>Store credentials are not ready</strong>Open this project and configure signing plus {buildPlatform.includes('Android') && buildPlatform.includes('iOS') ? 'both stores' : buildPlatform.includes('Android') ? 'Google Play' : 'App Store Connect'} first. You can still choose Build only without store credentials.</span></div>}</>}
    {active === 'New workflow' && <><label className="settings-field">Workflow name<input name="name" required /></label><label className="settings-field">Description<input name="detail" /></label><label className="settings-field">Trigger<select name="trigger"><option>Pull request opened</option><option>Branch updated</option><option>Every day · 02:00 UTC</option></select></label></>}
    {active === 'Invite member' && <><label className="settings-field">Name<input name="name" /></label><label className="settings-field">Email<input name="email" type="email" required /></label><label className="settings-field">Role<select name="role"><option>Member</option><option>Admin</option></select></label></>}
    {error && <p className="auth-message auth-message-error" role="alert">{error}</p>}
    <div className="settings-save-row"><button type="button" className="secondary-button" onClick={() => onNavigate('Overview')}>Cancel</button><button className="primary-button" disabled={pending || (publishing && !publishReady)}>{pending ? <LoaderCircle className="auth-spinner" size={15} /> : publishing ? <Rocket size={15} /> : <Plus size={15} />}{pending ? 'Saving…' : publishing ? 'Build & publish' : active === 'New build' ? 'Build only' : title}</button></div>
  </form></section></>
}

function SettingsPage({ active, workspace, onNavigate, onWorkspaceChange, onNotice }: Props) {
  const [settings, setSettings] = useState<Settings>(workspace.settings)
  const [pending, setPending] = useState(false)
  const tab = active === 'Settings' ? 'General' : active
  async function save() { setPending(true); try { const result = await backend.updateSettings(settings); onWorkspaceChange(result.workspace); onNotice('Workspace settings saved.') } catch (error) { onNotice(error instanceof Error ? error.message : 'Could not save settings.') } finally { setPending(false) } }
  return <><PageHeader eyebrow="PREFERENCES / SETTINGS" title={tab} description="Manage settings stored for your workspace." /><div className="settings-layout"><nav className="settings-nav">{['General', 'Members', 'Security', 'Build defaults', 'Notifications'].map((item) => <button key={item} className={tab === item ? 'settings-nav-active' : ''} onClick={() => onNavigate(item === 'General' ? 'Settings' : item)}><Settings2 size={15} />{item}</button>)}</nav><section className="workspace-panel settings-panel"><h2>{tab}</h2>
    {tab === 'Members' ? <><div className="workspace-workflow-list">{workspace.members.map((member) => <article className="workspace-workflow-row" key={member.id}><div className="workspace-grow"><strong>{member.name}</strong><span>{member.email}</span></div><State value={member.role} /></article>)}</div><button className="primary-button" onClick={() => onNavigate('Invite member')}><Plus size={15} />Invite member</button></> : <>
      {tab === 'General' && <><label className="settings-field">Workspace name<input value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value })} /></label><label className="settings-field">Workspace slug<input value={settings.slug} onChange={(e) => setSettings({ ...settings, slug: e.target.value })} /></label></>}
      {tab === 'Security' && <label className="settings-field">Session timeout<select value={settings.session_timeout} onChange={(e) => setSettings({ ...settings, session_timeout: e.target.value })}><option value="12-hours">12 hours</option><option value="24-hours">24 hours</option></select></label>}
      {tab === 'Build defaults' && <><label className="settings-field">Default region<select value={settings.region} onChange={(e) => setSettings({ ...settings, region: e.target.value })}><option value="us-east">US East</option><option value="eu-west">EU West</option></select></label><label className="settings-field">Default platform<select value={settings.default_platform} onChange={(e) => setSettings({ ...settings, default_platform: e.target.value })}><option value="both">iOS and Android</option><option value="ios">iOS</option><option value="android">Android</option></select></label></>}
      {tab === 'Notifications' && <div className="notification-options"><label className="notification-option"><input type="checkbox" checked={settings.build_notifications} onChange={(e) => setSettings({ ...settings, build_notifications: e.target.checked })} />Build status updates</label><label className="notification-option"><input type="checkbox" checked={settings.deploy_notifications} onChange={(e) => setSettings({ ...settings, deploy_notifications: e.target.checked })} />Deployment updates</label><label className="notification-option"><input type="checkbox" checked={settings.weekly_summary} onChange={(e) => setSettings({ ...settings, weekly_summary: e.target.checked })} />Weekly summary</label></div>}
      <div className="settings-save-row"><span>Changes are persisted in MongoDB.</span><button className="primary-button" onClick={save} disabled={pending}>{pending ? <LoaderCircle className="auth-spinner" size={15} /> : <Check size={15} />}Save changes</button></div>
    </>}
  </section></div></>
}

const documentationSections = [
  ['overview', 'Platform overview'],
  ['quick-start', 'Quick start'],
  ['github', 'GitHub setup'],
  ['builds', 'Builds and versions'],
  ['monitoring', 'Monitoring and cancellation'],
  ['artifacts', 'Artifacts'],
  ['previews', 'App previews'],
  ['releases', 'Signing and publishing'],
  ['security', 'Security'],
  ['troubleshooting', 'Troubleshooting'],
] as const

function DocumentationSection({ id, icon: Icon, title, description, children }: { id: string; icon: typeof Activity; title: string; description: string; children: ReactNode }) {
  return <section className="workspace-panel docs-section" id={`docs-${id}`}><div className="workspace-panel-heading docs-section-heading"><div className="docs-section-icon"><Icon size={17} /></div><div><h2>{title}</h2><p>{description}</p></div></div><div className="docs-section-body">{children}</div></section>
}

function DocumentationPage({ onNavigate }: Props) {
  return <><PageHeader eyebrow="SMARTBUILDER / DOCUMENTATION" title="Documentation" description="Everything you need to connect a repository, build mobile apps, inspect runs, and ship releases." action="Connect project" onAction={() => onNavigate('New project')} />
    <div className="docs-layout">
      <aside className="workspace-panel docs-toc" aria-label="Documentation contents">
        <div className="docs-toc-heading"><CircleHelp size={16} /><div><strong>On this page</strong><span>SmartBuilder guide</span></div></div>
        <nav>{documentationSections.map(([id, label], index) => <a key={id} href={`#docs-${id}`}><span>{String(index + 1).padStart(2, '0')}</span>{label}</a>)}</nav>
        <div className="docs-toc-help"><ShieldCheck size={15} /><span>Credentials are sent to GitHub Actions secrets and are never returned by SmartBuilder.</span></div>
      </aside>

      <div className="docs-content">
        <section className="workspace-panel docs-hero" id="docs-overview">
          <div className="docs-hero-copy"><span className="docs-kicker"><Rocket size={14} /> MOBILE CI/CD, SIMPLIFIED</span><h2>Build Flutter and React Native apps without managing CI/CD files by hand.</h2><p>SmartBuilder connects to a user&apos;s GitHub repository, configures a reusable GitHub Actions workflow, starts Android and iOS builds, tracks each step, and makes the generated packages available from one dashboard.</p><div className="docs-actions"><button className="primary-button" onClick={() => onNavigate('New project')}><GitBranch size={15} />Connect a repository</button><button className="secondary-button" onClick={() => onNavigate('New build')}><Zap size={15} />Start a build</button></div></div>
          <div className="docs-flow" aria-label="SmartBuilder build flow"><div><GitBranch size={16} /><span>Repository</span></div><ArrowRight size={14} /><div><Settings2 size={16} /><span>SmartBuilder</span></div><ArrowRight size={14} /><div><Activity size={16} /><span>GitHub Actions</span></div><ArrowRight size={14} /><div><Box size={16} /><span>Artifact</span></div></div>
        </section>

        <DocumentationSection id="quick-start" icon={Zap} title="Quick start" description="Go from a repository to a downloadable mobile package.">
          <div className="docs-step-grid">
            {[
              ['1', 'Connect GitHub', 'Authorize your GitHub account, then install the SmartBuilder GitHub App on the repositories you want to build.'],
              ['2', 'Connect a project', 'Choose the repository, platform, and runtime. SmartBuilder commits only the missing workflow and build scripts.'],
              ['3', 'Start a build', 'Select a branch or tag, platform, output format, and whether the successful package should be published.'],
              ['4', 'Follow the run', 'Open Build details to see the live execution graph, step logs, duration, status, and available controls.'],
              ['5', 'Download or publish', 'Download APK, AAB, unsigned IPA, or ZIP from Artifacts, or publish a signed release to a configured store.'],
            ].map(([number, title, detail]) => <article className="docs-step" key={number}><span>{number}</span><div><strong>{title}</strong><p>{detail}</p></div></article>)}
          </div>
          <div className="docs-callout docs-callout-info"><CircleHelp size={16} /><div><strong>GitHub is the build runner.</strong><p>SmartBuilder orchestrates the process and presents it in a simpler interface. Android jobs run on Linux runners; iOS jobs require GitHub&apos;s macOS runners.</p></div></div>
        </DocumentationSection>

        <DocumentationSection id="github" icon={GitBranch} title="GitHub App setup" description="Repository access is granted explicitly and can be changed at any time.">
          <div className="docs-two-column">
            <div><h3>For a SmartBuilder administrator</h3><ol className="docs-list"><li>Create a GitHub App and configure its homepage, callback, setup, and webhook URLs.</li><li>Grant read/write repository access to Actions, Contents, and Workflows. Metadata read access is mandatory.</li><li>Subscribe to workflow run, workflow job, installation, installation repositories, and push events used by the integration.</li><li>Generate the App private key and client secret, then configure the backend environment variables.</li></ol></div>
            <div><h3>For each user</h3><ol className="docs-list"><li>Choose <strong>Connect project</strong> in SmartBuilder.</li><li>Connect the GitHub account that owns or can access the repository.</li><li>Install or configure the GitHub App for all repositories or selected repositories.</li><li>Return to SmartBuilder and refresh the repository list.</li></ol></div>
          </div>
          <div className="docs-code-grid"><div><span>OAuth callback</span><code>/api/v1/integrations/github/callback</code></div><div><span>GitHub webhook</span><code>/api/v1/webhooks/github</code></div><div><span>Workflow path</span><code>.github/workflows/smartbuilder-mobile.yml</code></div><div><span>Build scripts</span><code>.smartbuilder/build-*.sh</code></div></div>
          <p className="docs-footnote">After GitHub App permissions change, the repository owner must approve the new permissions on the app installation before SmartBuilder can use them.</p>
        </DocumentationSection>

        <DocumentationSection id="builds" icon={Activity} title="Builds, platforms, and toolchains" description="Use repository versions automatically or choose a per-project override.">
          <div className="docs-card-grid">
            <article className="docs-mini-card"><Smartphone size={18} /><strong>Android</strong><p>Build an APK for direct installation, an AAB for Google Play, or both outputs in one run.</p></article>
            <article className="docs-mini-card"><Smartphone size={18} /><strong>iOS</strong><p>Build an unsigned IPA for validation or configure Apple signing for distribution and App Store Connect.</p></article>
            <article className="docs-mini-card"><Code2 size={18} /><strong>Flutter</strong><p>SmartBuilder detects FVM and Flutter project configuration, then builds through the Flutter CLI.</p></article>
            <article className="docs-mini-card"><Code2 size={18} /><strong>React Native</strong><p>SmartBuilder detects Node, Java, Gradle, AGP, and Kotlin requirements before running the native build.</p></article>
          </div>
          <h3>Version selection</h3><div className="docs-two-column"><div><h4>Auto-detect from repository</h4><p className="docs-copy">Recommended for most projects. SmartBuilder reads files such as <code>.nvmrc</code>, <code>.node-version</code>, <code>package.json</code>, the Gradle wrapper, Android Gradle Plugin configuration, Kotlin configuration, and Flutter/FVM files.</p></div><div><h4>Explicit overrides</h4><p className="docs-copy">Open a project, choose versions in <strong>Build toolchain</strong>, and save them. Overrides are stored per project and sent to every subsequent GitHub Actions run.</p></div></div>
          <div className="docs-callout"><Settings2 size={16} /><div><strong>Existing repository configuration remains authoritative.</strong><p>SmartBuilder does not upgrade application dependencies just to make a build pass. A dependency or application-code incompatibility must be fixed in the repository.</p></div></div>
        </DocumentationSection>

        <DocumentationSection id="monitoring" icon={Terminal} title="Monitor, cancel, and retry builds" description="Build details mirror the GitHub Actions job without requiring users to leave SmartBuilder.">
          <div className="docs-two-column">
            <div><h3>Live execution view</h3><ul className="docs-list"><li>Only the selected platform and executed workflow nodes are shown.</li><li>Successful, running, failed, waiting, and skipped states use distinct colors.</li><li>Select a node to expand its console output.</li><li>Logs can be collapsed and copied from the console toolbar.</li><li>The page polls for updates while a build remains active.</li></ul></div>
            <div><h3>Build controls</h3><ul className="docs-list"><li><strong>Cancel build</strong> is available while a run is queued or running.</li><li>Cancellation is forwarded to GitHub Actions and can take a few seconds to settle.</li><li><strong>Retry build</strong> appears for failed or canceled builds and creates a fresh build record.</li><li><strong>Open GitHub</strong> remains available for the original GitHub run.</li></ul></div>
          </div>
          <div className="docs-status-row">{['Queued', 'Running', 'Succeeded', 'Failed', 'Canceled'].map((status) => <State key={status} value={status} />)}</div>
          <div className="docs-callout docs-callout-warning"><AlertTriangle size={16} /><div><strong>Cancellation is not deletion.</strong><p>The canceled build and its logs remain in build history for audit and troubleshooting. Artifacts are available only if GitHub uploaded them before the run stopped.</p></div></div>
        </DocumentationSection>

        <DocumentationSection id="artifacts" icon={FileArchive} title="Artifacts and downloads" description="Successful build packages are indexed from GitHub Actions and presented in SmartBuilder.">
          <div className="docs-table-wrap"><table className="docs-table"><thead><tr><th>Format</th><th>Purpose</th><th>Signing</th><th>Download</th></tr></thead><tbody>
            <tr><td><code>APK</code></td><td>Android testing and direct installation</td><td>Optional for debug; required for release</td><td>APK or complete ZIP</td></tr>
            <tr><td><code>AAB</code></td><td>Google Play release package</td><td>Required</td><td>AAB or complete ZIP</td></tr>
            <tr><td><code>IPA</code></td><td>iOS package</td><td>Unsigned for validation; signed for distribution</td><td>IPA or complete ZIP</td></tr>
            <tr><td><code>iOS Simulator</code></td><td>Interactive testing on a macOS Simulator host</td><td>Not signed; built specifically for Simulator</td><td>Complete ZIP</td></tr>
            <tr><td><code>ZIP</code></td><td>Original GitHub Actions artifact archive</td><td>Contains the generated files as uploaded</td><td>Complete archive</td></tr>
          </tbody></table></div>
          <div className="docs-actions"><button className="secondary-button" onClick={() => onNavigate('Artifacts')}><Download size={15} />Open artifacts</button></div>
        </DocumentationSection>

        <DocumentationSection id="previews" icon={MonitorPlay} title="Interactive Android and iOS previews" description="Run the Android APK or iOS Simulator app that was actually built on a private self-hosted device.">
          <div className="docs-two-column">
            <div><h3>Create a preview</h3><ol className="docs-list"><li>Build an Android <strong>APK</strong> or <strong>iOS Simulator</strong> artifact. AAB and IPA store packages cannot be launched directly.</li><li>Open <strong>Previews</strong>, choose the runnable artifact, and create its preview.</li><li>Choose <strong>Start device</strong>. SmartBuilder waits for Android or iOS to finish booting before it transfers, installs, and launches the app.</li></ol></div>
            <div><h3>Session lifecycle</h3><ol className="docs-list"><li>Android runs on a KVM host; iOS runs on a separate Mac with Xcode. Both consume resources only while their sessions are active.</li><li>Choose <strong>Stop device</strong> when testing is complete, or allow the configured session TTL to stop it automatically.</li><li>Each session is private and uses a short-lived, unguessable viewing URL.</li></ol></div>
          </div>
          <h3>Create a visual tour</h3><p className="docs-copy">Navigate to an important screen, give it a useful name such as <strong>Sign in</strong> or <strong>Checkout confirmation</strong>, and choose <strong>Capture screen</strong>. Repeat this for each page you want to document. SmartBuilder stores up to 12 private screenshots per preview and shows them as a reusable gallery.</p>
          <div className="docs-callout docs-callout-info"><ShieldCheck size={16} /><div><strong>The device session is temporary.</strong><p>SmartBuilder runs Android on its KVM-enabled host and iOS on its Mac/Xcode host. It stores only preview metadata and screenshots saved by a workspace member. Signing keys and store credentials are never sent to either preview host.</p></div></div>
          <div className="docs-actions"><button className="secondary-button" onClick={() => onNavigate('Previews')}><MonitorPlay size={15} />Open preview studio</button></div>
        </DocumentationSection>

        <DocumentationSection id="releases" icon={Store} title="Signing and store publishing" description="Building a package and publishing it are separate choices.">
          <div className="docs-two-column">
            <div><h3>Android release</h3><ul className="docs-list"><li>Upload a <code>.jks</code> or <code>.keystore</code> file.</li><li>Provide the keystore password, key alias, key password, and application package name.</li><li>Optionally upload a Google Play service-account JSON key.</li><li>Choose internal, alpha, beta, or production as the default Play track.</li></ul></div>
            <div><h3>iOS release</h3><ul className="docs-list"><li>Upload the Apple distribution certificate and its password.</li><li>Upload the matching provisioning profile and provide the bundle identifier.</li><li>Optionally configure App Store Connect API credentials for direct upload.</li><li>Apple may continue processing or reviewing the upload after SmartBuilder succeeds.</li></ul></div>
          </div>
          <div className="docs-callout docs-callout-info"><KeyRound size={16} /><div><strong>Build only is always available.</strong><p>Users can generate and download an unsigned or locally signed package without publishing it. Store credentials are required only when <strong>Build and publish</strong> is selected.</p></div></div>
        </DocumentationSection>

        <DocumentationSection id="security" icon={ShieldCheck} title="Security model" description="Keep credentials out of source control and expose only the access each service needs.">
          <div className="docs-card-grid docs-security-grid">
            <article className="docs-mini-card"><KeyRound size={18} /><strong>Secrets</strong><p>Never commit <code>.env</code>, private keys, signing certificates, keystores, or service-account JSON files.</p></article>
            <article className="docs-mini-card"><ShieldCheck size={18} /><strong>GitHub access</strong><p>Prefer selected repositories and the minimum GitHub App permissions required by the workflow.</p></article>
            <article className="docs-mini-card"><Users size={18} /><strong>User isolation</strong><p>Workspace resources are fetched for the authenticated user; build records and projects are not shared globally.</p></article>
            <article className="docs-mini-card"><Store size={18} /><strong>Release credentials</strong><p>Signing and publishing values are written as encrypted GitHub Actions secrets and are not returned in API responses.</p></article>
          </div>
          <div className="docs-callout docs-callout-warning"><AlertTriangle size={16} /><div><strong>Rotate any secret exposed in a screenshot or chat.</strong><p>This includes MongoDB credentials, GitHub client secrets, webhook secrets, private keys, keystore passwords, and store API keys.</p></div></div>
        </DocumentationSection>

        <DocumentationSection id="troubleshooting" icon={CircleHelp} title="Troubleshooting" description="Common symptoms, likely causes, and the next action to take.">
          <div className="docs-troubleshooting">
            {[
              ['Build stays queued', 'Open the build details page. Confirm the GitHub run exists, the app installation can access the repository, and a suitable GitHub-hosted runner is available.'],
              ['Dashboard does not update', 'Verify the frontend points to the deployed API, the API is reachable, webhook deliveries succeed, and the page polling request is not blocked by CORS or authentication.'],
              ['Repository is missing', 'Configure the GitHub App installation, add the repository, approve any new permissions, then use Refresh repositories.'],
              ['React Native build fails', 'Expand Build Android and copy the complete log. Dependency, Gradle, Java, Kotlin, native-module, and application-code failures originate in the repository even though SmartBuilder launches the build.'],
              ['Gradle reports low memory', 'The build may still complete. If it fails with an out-of-memory error, increase org.gradle.jvmargs in the repository gradle.properties file.'],
              ['Artifact download times out', 'Refresh artifacts and try again. Large archives are streamed from GitHub; network latency or an expired GitHub artifact can interrupt the request.'],
              ['iOS succeeds but cannot be installed', 'An unsigned IPA proves the code compiled but is not distributable. Configure Apple signing and rebuild for a device or store release.'],
              ['Store upload is skipped', 'The build was started as Build only, credentials are incomplete, or the selected platform/output does not support that store.'],
            ].map(([problem, answer]) => <details key={problem}><summary><span>{problem}</span><ChevronDown size={15} /></summary><p>{answer}</p></details>)}
          </div>
          <div className="docs-callout"><Terminal size={16} /><div><strong>When asking for help</strong><p>Include the project runtime, platform, output type, build ID, failed step name, and copied console output. Remove passwords, tokens, and private keys first.</p></div></div>
        </DocumentationSection>
      </div>
    </div>
  </>
}

function Informational({ active, onNavigate }: Props) {
  const status = active === 'Status'
  const title = status ? 'System status' : active
  const detail = status ? 'All SmartBuilder API and build orchestration services are operational.' : 'This view is connected to your workspace. Use the quick links to continue.'
  return <><PageHeader eyebrow="SMARTBUILDER" title={title} description={detail} /><section className="workspace-panel simple-intro-panel"><div className="simple-page-icon">{status ? <ShieldCheck size={20} /> : <CircleHelp size={20} />}</div><h2>{status ? 'Everything is running smoothly' : title}</h2><p>{detail}</p><button className="text-button" onClick={() => onNavigate('Overview')}>Back to overview <ArrowRight size={14} /></button></section></>
}

class PreviewStudioErrorBoundary extends Component<{ children: ReactNode; onNavigate: (label: string) => void }, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: unknown) {
    console.error('Preview Studio failed to render', error)
  }

  render() {
    if (this.state.hasError) {
      return <section className="workspace-panel preview-runtime-error" role="alert">
        <div className="simple-page-icon"><AlertTriangle size={20} /></div>
        <h2>Preview temporarily unavailable</h2>
        <p>The emulator returned an incomplete response. Your builds and saved screenshots are safe.</p>
        <div className="preview-runtime-error-actions">
          <button type="button" className="primary-button" onClick={() => window.location.reload()}>Reload preview</button>
          <button type="button" className="secondary-button" onClick={() => this.props.onNavigate('Artifacts')}>Open artifacts</button>
        </div>
      </section>
    }
    return this.props.children
  }
}

export function SectionPage(props: Props) {
  if (props.active === 'Projects') return <Projects {...props} />
  if (props.active === 'Builds') return <Builds {...props} />
  if (props.active === 'Build details') return <BuildDetailsView {...props} />
  if (props.active === 'Project details') return <ProjectDetailsView {...props} />
  if (props.active === 'Workflows') return <Workflows {...props} />
  if (props.active === 'Artifacts') return <Artifacts {...props} />
  if (props.active === 'Previews') return <PreviewStudioErrorBoundary onNavigate={props.onNavigate}><PreviewStudio {...props} /></PreviewStudioErrorBoundary>
  if (props.active === 'Deployments') return <Deployments {...props} />
  if (props.active === 'Docs') return <DocumentationPage {...props} />
  if (['Settings', 'Profile', 'Members', 'Integrations', 'Code signing', 'Security', 'Build defaults', 'Notifications'].includes(props.active)) return <ExhaustiveSettingsPage {...props} />
  if (props.active === 'New project') return <ProjectSetupForm {...props} />
  if (['New build', 'New workflow', 'New deployment', 'Invite member'].includes(props.active)) return <ActionForm {...props} />
  return <Informational {...props} />
}
