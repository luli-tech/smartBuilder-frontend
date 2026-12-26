'use client'

import { useEffect, useState } from 'react'
import {
  Bell, Check, CheckCircle2, CloudCog, ExternalLink, GitBranch, KeyRound,
  Layers3, LoaderCircle, Lock, LogOut, Mail, MessageSquare, Plus, RefreshCw, Settings2,
  ShieldCheck, Smartphone, Store, User as UserIcon, Users, Wrench, XCircle,
} from 'lucide-react'
import { backend, GitHubIntegration, GitHubRepository, Settings, User, Workspace } from '../../lib/api'
import { ProjectRuntimeIcon } from './project-runtime-icon'

export type SettingsTab =
  | 'Profile'
  | 'General'
  | 'Members'
  | 'Integrations'
  | 'Code signing'
  | 'Build defaults'
  | 'Security'
  | 'Notifications'

const SETTINGS_TABS: { id: SettingsTab; label: string; icon: typeof Settings2; description: string }[] = [
  { id: 'Profile', label: 'Profile', icon: UserIcon, description: 'Your account identity, role, and active session.' },
  { id: 'General', label: 'General', icon: Settings2, description: 'Workspace name, slug, plan, and usage overview.' },
  { id: 'Members', label: 'Members', icon: Users, description: 'People with access to this workspace.' },
  { id: 'Integrations', label: 'Integrations', icon: GitBranch, description: 'GitHub App, repositories, OAuth, and build runners.' },
  { id: 'Code signing', label: 'Code signing', icon: KeyRound, description: 'Android keystores, iOS certificates, and store credentials.' },
  { id: 'Build defaults', label: 'Build defaults', icon: Wrench, description: 'Default runner region and target platform.' },
  { id: 'Security', label: 'Security', icon: ShieldCheck, description: 'Session lifetime, encryption, and access controls.' },
  { id: 'Notifications', label: 'Notifications', icon: Bell, description: 'Choose which workspace events notify your team.' },
]

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'SB'
}

export function SettingsPage({
  active,
  workspace,
  onNavigate,
  onOpenProject,
  onWorkspaceChange,
  onNotice,
}: {
  active: string
  workspace: Workspace
  onNavigate: (label: string) => void
  onOpenProject: (projectID: string) => void
  onWorkspaceChange: (workspace: Workspace) => void
  onNotice: (message: string) => void
}) {
  const mappedInitial: SettingsTab = (() => {
    const found = SETTINGS_TABS.find((t) => t.id.toLowerCase() === active.toLowerCase())
    if (found) return found.id
    return 'General'
  })()

  const [tab, setTab] = useState<SettingsTab>(mappedInitial)
  const [settings, setSettings] = useState<Settings>(workspace.settings)
  const [saving, setSaving] = useState(false)

  // Live session profile state
  const [sessionUser, setSessionUser] = useState<User | null>(null)
  const [sessionExpiry, setSessionExpiry] = useState<string>('')
  const [loggingOut, setLoggingOut] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  // Live GitHub integration state
  const [integration, setIntegration] = useState<GitHubIntegration | null>(null)
  const [repos, setRepos] = useState<GitHubRepository[]>([])
  const [loadingIntegration, setLoadingIntegration] = useState(false)
  const [integrationBusy, setIntegrationBusy] = useState(false)

  useEffect(() => {
    const found = SETTINGS_TABS.find((t) => t.id.toLowerCase() === active.toLowerCase())
    if (found) setTab(found.id)
  }, [active])

  useEffect(() => {
    setSettings(workspace.settings)
  }, [workspace.settings])

  useEffect(() => {
    let cancelled = false
    backend.session().then((res) => {
      if (cancelled) return
      setSessionUser(res.user)
      setSessionExpiry(res.expires_at)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  async function refreshIntegration() {
    setLoadingIntegration(true)
    try {
      const res = await backend.githubIntegration()
      setIntegration(res.integration)
      if (res.integration.connected) {
        const repoRes = await backend.githubRepositories()
        setRepos(repoRes.repositories ?? [])
      } else {
        setRepos([])
      }
    } catch {
      // Keep UI usable even if integration endpoint temporarily fails
    } finally {
      setLoadingIntegration(false)
    }
  }

  useEffect(() => {
    if (tab === 'Integrations' && !integration && !loadingIntegration) {
      void refreshIntegration()
    }
  }, [tab])

  async function saveSettings() {
    setSaving(true)
    try {
      const result = await backend.updateSettings(settings)
      onWorkspaceChange(result.workspace)
      onNotice('Workspace settings saved.')
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Could not save settings.')
    } finally {
      setSaving(false)
    }
  }

  async function connectGitHub() {
    setIntegrationBusy(true)
    try {
      const res = await backend.startGitHubOAuth()
      window.location.href = res.authorize_url
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Could not start GitHub authorization.')
      setIntegrationBusy(false)
    }
  }

  async function disconnectGitHub() {
    setIntegrationBusy(true)
    try {
      await backend.disconnectGitHub()
      setRepos([])
      await refreshIntegration()
      onNotice('GitHub account disconnected.')
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Could not disconnect GitHub.')
    } finally {
      setIntegrationBusy(false)
    }
  }

  async function handleSignOut() {
    setLoggingOut(true)
    try {
      await backend.logout()
      window.location.href = '/sign-in'
    } catch {
      setLoggingOut(false)
      onNotice('Could not sign out right now.')
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return
    setDeletingAccount(true)
    setDeleteError('')
    try {
      await backend.deleteAccount()
      window.location.href = '/sign-in'
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Could not delete your account.')
      setDeletingAccount(false)
    }
  }

  const currentTabMeta = SETTINGS_TABS.find((t) => t.id === tab) ?? SETTINGS_TABS[1]
  const usedPercent = Math.min(100, Math.round((workspace.used_minutes / Math.max(1, workspace.total_minutes)) * 100))

  const androidSignedCount = workspace.projects.filter((p) => p.release?.android_signing_configured).length
  const playConfiguredCount = workspace.projects.filter((p) => p.release?.google_play_configured).length
  const iosSignedCount = workspace.projects.filter((p) => p.release?.ios_signing_configured).length
  const appStoreConfiguredCount = workspace.projects.filter((p) => p.release?.app_store_configured).length

  const hasSaveBar = tab === 'General' || tab === 'Build defaults' || tab === 'Security' || tab === 'Notifications'

  return (
    <div className="stg-page">
      <div className="workspace-page-header">
        <div>
          <div className="eyebrow"><span className="live-indicator" />PREFERENCES / SETTINGS</div>
          <h1>Settings</h1>
          <p>Manage your profile, workspace, GitHub integrations, code signing, and security.</p>
        </div>
      </div>

      <div className="stg-layout">
        <nav className="stg-nav" aria-label="Settings sections">
          {SETTINGS_TABS.map((item) => {
            const Icon = item.icon
            const isActive = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                className={`stg-nav-item ${isActive ? 'is-active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <section className="workspace-panel stg-panel">
          <div className="workspace-panel-heading stg-panel-head">
            <div>
              <h2>{currentTabMeta.label}</h2>
              <p>{currentTabMeta.description}</p>
            </div>
            {tab === 'Integrations' && (
              <button type="button" className="secondary-button stg-sm-btn" onClick={() => void refreshIntegration()} disabled={loadingIntegration}>
                <RefreshCw size={13} className={loadingIntegration ? 'auth-spinner' : ''} />
                <span>Refresh</span>
              </button>
            )}
            {tab === 'Members' && (
              <button type="button" className="primary-button stg-sm-btn" onClick={() => onNavigate('Invite member')}>
                <Plus size={14} />
                <span>Invite member</span>
              </button>
            )}
          </div>

          <div className="stg-body">
            {tab === 'Profile' && (
              <div className="stg-stack">
                <div className="stg-profile-card">
                  <div className="stg-avatar">{initials(sessionUser?.name ?? workspace.members[0]?.name ?? 'User')}</div>
                  <div className="stg-profile-meta">
                    <strong>{sessionUser?.name ?? workspace.members[0]?.name ?? 'Loading…'}</strong>
                    <span>{sessionUser?.email ?? workspace.members[0]?.email ?? '—'}</span>
                    <div className="stg-pill-row">
                      <span className="stg-pill is-accent">{sessionUser?.role ?? 'user'}</span>
                      <span className="stg-pill is-green"><CheckCircle2 size={11} /> {sessionUser?.status ?? 'active'}</span>
                    </div>
                  </div>
                  <button type="button" className="secondary-button stg-danger-btn" onClick={() => void handleSignOut()} disabled={loggingOut}>
                    {loggingOut ? <LoaderCircle size={14} className="auth-spinner" /> : <LogOut size={14} />}
                    <span>{loggingOut ? 'Signing out…' : 'Sign out'}</span>
                  </button>
                </div>

                <div className="stg-kv-grid">
                  <div className="stg-kv">
                    <span>User ID</span>
                    <code>{sessionUser?.id ?? '—'}</code>
                  </div>
                  <div className="stg-kv">
                    <span>Authentication</span>
                    <strong>Encrypted HTTP-only session</strong>
                  </div>
                  <div className="stg-kv">
                    <span>Session expires</span>
                    <strong>{sessionExpiry ? new Date(sessionExpiry).toLocaleString() : '—'}</strong>
                  </div>
                  <div className="stg-kv">
                    <span>Workspace plan</span>
                    <strong>{workspace.plan} · {workspace.used_minutes} / {workspace.total_minutes} min</strong>
                  </div>
                </div>
              </div>
            )}

            {tab === 'General' && (
              <div className="stg-stack">
                <div className="stg-form-grid">
                  <label className="settings-field">
                    Workspace name
                    <input value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value })} />
                  </label>
                  <label className="settings-field">
                    Workspace slug
                    <input value={settings.slug} onChange={(e) => setSettings({ ...settings, slug: e.target.value })} />
                  </label>
                </div>

                <div className="stg-usage-box">
                  <div className="stg-usage-top">
                    <div>
                      <strong>Build minutes quota ({workspace.plan})</strong>
                      <p>{workspace.used_minutes} of {workspace.total_minutes} minutes used</p>
                    </div>
                    <button type="button" className="secondary-button stg-sm-btn" onClick={() => onNavigate('Plans')}>
                      View plans
                    </button>
                  </div>
                  <div className="usage-track"><div className="usage-value" style={{ width: `${usedPercent}%` }} /></div>
                </div>

                <div className="stg-kv-grid">
                  <div className="stg-kv"><span>Projects</span><strong>{workspace.projects.length}</strong></div>
                  <div className="stg-kv"><span>Total builds</span><strong>{workspace.builds.length}</strong></div>
                  <div className="stg-kv"><span>Artifacts</span><strong>{workspace.artifacts.length}</strong></div>
                  <div className="stg-kv"><span>Previews</span><strong>{workspace.previews.length}</strong></div>
                </div>
              </div>
            )}

            {tab === 'Members' && (
              <div className="stg-list">
                {workspace.members.map((member) => (
                  <article className="stg-list-row" key={member.id}>
                    <div className="stg-avatar stg-avatar-sm">{initials(member.name)}</div>
                    <div className="stg-list-copy">
                      <strong>{member.name}</strong>
                      <span>{member.email}</span>
                    </div>
                    <span className="stg-pill is-accent">{member.role}</span>
                  </article>
                ))}
              </div>
            )}

            {tab === 'Integrations' && (
              <div className="stg-stack">
                <div className="stg-integration-card">
                  <div className="stg-integration-head">
                    <div className="stg-integration-icon"><GitBranch size={18} /></div>
                    <div className="stg-list-copy">
                      <strong>GitHub App &amp; OAuth</strong>
                      <span>Connect repositories, dispatch workflows, and store encrypted signing secrets.</span>
                    </div>
                    <span className={`stg-pill ${integration?.connected ? 'is-green' : ''}`}>
                      {loadingIntegration ? 'Checking…' : integration?.connected ? 'Connected' : 'Not connected'}
                    </span>
                  </div>

                  {integration?.connected && integration.account && (
                    <div className="stg-account-strip">
                      <span>Authorized as <strong>@{integration.account.login}</strong></span>
                      <span>{repos.length} installed {repos.length === 1 ? 'repository' : 'repositories'}</span>
                    </div>
                  )}

                  <div className="stg-kv-grid">
                    <div className="stg-kv"><span>GitHub App</span><strong>{integration?.configured ? 'Configured' : 'Missing env config'}</strong></div>
                    <div className="stg-kv"><span>OAuth sign-in</span><strong>{integration?.oauth_configured ? 'Enabled' : 'Disabled'}</strong></div>
                    <div className="stg-kv"><span>Workflow path</span><code>{integration?.workflow_path ?? '.github/workflows/smartbuilder-mobile.yml'}</code></div>
                    <div className="stg-kv"><span>Connected projects</span><strong>{workspace.projects.filter((p) => p.cicd_ready).length} / {workspace.projects.length}</strong></div>
                  </div>

                  <div className="stg-action-row">
                    {integration?.connected ? (
                      <button type="button" className="secondary-button stg-danger-btn" onClick={() => void disconnectGitHub()} disabled={integrationBusy}>
                        {integrationBusy ? <LoaderCircle size={14} className="auth-spinner" /> : <XCircle size={14} />}
                        <span>Disconnect GitHub</span>
                      </button>
                    ) : (
                      <button type="button" className="primary-button" onClick={() => void connectGitHub()} disabled={integrationBusy || !integration?.oauth_configured}>
                        {integrationBusy ? <LoaderCircle size={14} className="auth-spinner" /> : <GitBranch size={14} />}
                        <span>Connect GitHub</span>
                      </button>
                    )}
                    {integration?.install_url && (
                      <a className="secondary-button" href={integration.install_url} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                        <span>Configure GitHub App</span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </div>

                <div className="stg-section-label">
                  <strong>Connected platforms &amp; channels</strong>
                  <span>Mobile stores, messaging, and email integrations for this workspace.</span>
                </div>

                <div className="stg-two-col">
                  <div className="stg-subcard">
                    <div className="stg-subcard-head">
                      <Smartphone size={16} />
                      <strong>Android &amp; Google Play</strong>
                      <span className={`stg-pill ${androidSignedCount > 0 || playConfiguredCount > 0 ? 'is-green' : ''}`} style={{ marginLeft: 'auto' }}>
                        {playConfiguredCount > 0 ? 'Play connected' : androidSignedCount > 0 ? 'Signing ready' : 'Not connected'}
                      </span>
                    </div>
                    <p>Sign APK/AAB builds and publish releases directly to Google Play tracks ({androidSignedCount} signed, {playConfiguredCount} Play-connected).</p>
                    <button type="button" className="secondary-button stg-sm-btn" style={{ width: 'fit-content' }} onClick={() => setTab('Code signing')}>
                      <span>{androidSignedCount > 0 ? 'Manage Android' : 'Configure Android'}</span>
                    </button>
                  </div>

                  <div className="stg-subcard">
                    <div className="stg-subcard-head">
                      <Store size={16} />
                      <strong>iOS &amp; App Store Connect</strong>
                      <span className={`stg-pill ${iosSignedCount > 0 || appStoreConfiguredCount > 0 ? 'is-green' : ''}`} style={{ marginLeft: 'auto' }}>
                        {appStoreConfiguredCount > 0 ? 'Store connected' : iosSignedCount > 0 ? 'Signing ready' : 'Not connected'}
                      </span>
                    </div>
                    <p>Sign IPA builds with `.p12` certificates and upload straight to TestFlight / App Store ({iosSignedCount} signed, {appStoreConfiguredCount} Store-connected).</p>
                    <button type="button" className="secondary-button stg-sm-btn" style={{ width: 'fit-content' }} onClick={() => setTab('Code signing')}>
                      <span>{iosSignedCount > 0 ? 'Manage iOS' : 'Configure iOS'}</span>
                    </button>
                  </div>

                  <div className="stg-subcard">
                    <div className="stg-subcard-head">
                      <MessageSquare size={16} />
                      <strong>Slack</strong>
                      <span className="stg-pill" style={{ marginLeft: 'auto' }}>Not connected</span>
                    </div>
                    <p>Send real-time build status, failure alerts, and release updates to your team&apos;s Slack channels.</p>
                    <span className="stg-pill is-accent" style={{ width: 'fit-content' }}>Coming soon</span>
                  </div>

                  <div className="stg-subcard">
                    <div className="stg-subcard-head">
                      <Mail size={16} />
                      <strong>Gmail &amp; Email</strong>
                      <span className="stg-pill" style={{ marginLeft: 'auto' }}>Not connected</span>
                    </div>
                    <p>Deliver build summaries, failure notifications, and account recovery emails via Gmail or SMTP.</p>
                    <span className="stg-pill is-accent" style={{ width: 'fit-content' }}>Coming soon</span>
                  </div>
                </div>

                <div className="stg-two-col">
                  <div className="stg-subcard">
                    <div className="stg-subcard-head">
                      <CloudCog size={16} />
                      <strong>SmartBuilder Managed Runner</strong>
                    </div>
                    <p>Users can choose either their own GitHub Actions or SmartBuilder&apos;s central runner with isolated per-project GitHub Environments for signing and store uploads.</p>
                    <span className="stg-pill is-green"><CheckCircle2 size={11} /> Available on New build</span>
                  </div>
                  <div className="stg-subcard">
                    <div className="stg-subcard-head">
                      <Lock size={16} />
                      <strong>Google OAuth Sign-In</strong>
                    </div>
                    <p>Allows users to sign in and create workspaces with a verified Google account alongside standard email/password authentication.</p>
                    <span className="stg-pill is-accent">Active</span>
                  </div>
                </div>
              </div>
            )}

            {tab === 'Code signing' && (
              <div className="stg-stack">
                <div className="stg-kv-grid">
                  <div className="stg-kv"><span>Android signing ready</span><strong>{androidSignedCount} / {workspace.projects.length}</strong></div>
                  <div className="stg-kv"><span>Google Play ready</span><strong>{playConfiguredCount} / {workspace.projects.length}</strong></div>
                  <div className="stg-kv"><span>iOS signing ready</span><strong>{iosSignedCount} / {workspace.projects.length}</strong></div>
                  <div className="stg-kv"><span>App Store ready</span><strong>{appStoreConfiguredCount} / {workspace.projects.length}</strong></div>
                </div>

                {workspace.projects.length === 0 ? (
                  <div className="stg-empty">
                    <KeyRound size={20} />
                    <strong>No projects connected yet</strong>
                    <p>Connect a GitHub repository first, then configure Android keystores, iOS certificates, and store publishing credentials.</p>
                    <button type="button" className="primary-button" onClick={() => onNavigate('New project')}>
                      <Plus size={14} /> Connect project
                    </button>
                  </div>
                ) : (
                  <div className="stg-list">
                    {workspace.projects.map((project) => (
                      <article className="stg-signing-row" key={project.id}>
                        <div className="stg-signing-main">
                          <ProjectRuntimeIcon runtime={project.runtime} />
                          <div className="stg-list-copy">
                            <strong>{project.name}</strong>
                            <span>{project.repo} · {project.platform}</span>
                          </div>
                        </div>
                        <div className="stg-signing-badges">
                          <span className={`stg-pill ${project.release?.android_signing_configured ? 'is-green' : ''}`}>
                            <Smartphone size={11} /> Android key {project.release?.android_signing_configured ? 'ready' : 'missing'}
                          </span>
                          <span className={`stg-pill ${project.release?.google_play_configured ? 'is-green' : ''}`}>
                            <Store size={11} /> Play {project.release?.google_play_configured ? 'ready' : 'optional'}
                          </span>
                          <span className={`stg-pill ${project.release?.ios_signing_configured ? 'is-green' : ''}`}>
                            <Smartphone size={11} /> iOS cert {project.release?.ios_signing_configured ? 'ready' : 'missing'}
                          </span>
                          <span className={`stg-pill ${project.release?.app_store_configured ? 'is-green' : ''}`}>
                            <Store size={11} /> App Store {project.release?.app_store_configured ? 'ready' : 'optional'}
                          </span>
                        </div>
                        <button type="button" className="secondary-button stg-sm-btn" onClick={() => onOpenProject(project.id)}>
                          <span>Configure</span>
                          <ExternalLink size={12} />
                        </button>
                      </article>
                    ))}
                  </div>
                )}

                <div className="stg-note">
                  <ShieldCheck size={15} />
                  <span>Keystores, `.p12` certificates, provisioning profiles, Google Play JSON keys, and App Store Connect `.p8` keys are encrypted directly into GitHub Actions secrets and isolated per-project environments (`smartbuilder-&lt;project_id&gt;`). SmartBuilder never stores or returns raw secrets.</span>
                </div>
              </div>
            )}

            {tab === 'Build defaults' && (
              <div className="stg-stack">
                <div className="stg-form-grid">
                  <label className="settings-field">
                    Default region
                    <select value={settings.region} onChange={(e) => setSettings({ ...settings, region: e.target.value })}>
                      <option value="us-east">US East</option>
                      <option value="eu-west">EU West</option>
                    </select>
                  </label>
                  <label className="settings-field">
                    Default platform
                    <select value={settings.default_platform} onChange={(e) => setSettings({ ...settings, default_platform: e.target.value })}>
                      <option value="both">iOS and Android</option>
                      <option value="ios">iOS</option>
                      <option value="android">Android</option>
                    </select>
                  </label>
                </div>
                <div className="stg-note">
                  <Layers3 size={15} />
                  <span>Per-project toolchain versions (Flutter, Node, Java, Gradle, AGP, Kotlin) can be overridden inside each project&apos;s details page.</span>
                </div>
              </div>
            )}

            {tab === 'Security' && (
              <div className="stg-stack">
                <div className="stg-form-grid">
                  <label className="settings-field">
                    Session timeout
                    <select value={settings.session_timeout} onChange={(e) => setSettings({ ...settings, session_timeout: e.target.value })}>
                      <option value="12-hours">12 hours</option>
                      <option value="24-hours">24 hours</option>
                    </select>
                  </label>
                </div>
                <div className="stg-danger-zone">
                  <div className="stg-list-copy">
                    <strong>Delete my account</strong>
                    <span>Permanently delete your SmartBuilder account and revoke all active sessions. This action cannot be undone.</span>
                  </div>
                  <button
                    type="button"
                    className="secondary-button stg-danger-btn"
                    onClick={() => { setDeleteConfirmText(''); setDeleteError(''); setDeleteOpen(true) }}
                  >
                    <XCircle size={14} />
                    <span>Delete my account</span>
                  </button>
                </div>
              </div>
            )}

            {tab === 'Notifications' && (
              <div className="stg-toggle-list">
                <label className="stg-toggle-row">
                  <div>
                    <strong>Build status updates</strong>
                    <span>Notify when queued, succeeded, failed, or canceled builds finish.</span>
                  </div>
                  <input type="checkbox" checked={settings.build_notifications} onChange={(e) => setSettings({ ...settings, build_notifications: e.target.checked })} />
                </label>
                <label className="stg-toggle-row">
                  <div>
                    <strong>Deployment updates</strong>
                    <span>Track Google Play and App Store Connect release uploads.</span>
                  </div>
                  <input type="checkbox" checked={settings.deploy_notifications} onChange={(e) => setSettings({ ...settings, deploy_notifications: e.target.checked })} />
                </label>
                <label className="stg-toggle-row">
                  <div>
                    <strong>Weekly summary</strong>
                    <span>Receive a weekly digest of workspace build minutes and success rate.</span>
                  </div>
                  <input type="checkbox" checked={settings.weekly_summary} onChange={(e) => setSettings({ ...settings, weekly_summary: e.target.checked })} />
                </label>
              </div>
            )}
          </div>

          {hasSaveBar && (
            <div className="settings-save-row stg-save-bar">
              <span>Changes are persisted to MongoDB.</span>
              <button type="button" className="primary-button" onClick={() => void saveSettings()} disabled={saving}>
                {saving ? <LoaderCircle className="auth-spinner" size={15} /> : <Check size={15} />}
                <span>{saving ? 'Saving…' : 'Save changes'}</span>
              </button>
            </div>
          )}
        </section>
      </div>

      {deleteOpen && (
        <div className="project-delete-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-account-title" onClick={() => { if (!deletingAccount) setDeleteOpen(false) }}>
          <div className="project-delete-modal" onClick={(event) => event.stopPropagation()}>
            <div className="project-delete-modal-icon"><XCircle size={20} /></div>
            <div className="project-delete-modal-copy">
              <span className="project-delete-modal-eyebrow">Danger zone</span>
              <h2 id="delete-account-title">Delete my account</h2>
              <p>This permanently deletes your user profile and signs you out everywhere. Type <strong>DELETE</strong> below to confirm.</p>
              <label className="settings-field" style={{ marginTop: '14px' }}>
                Confirmation
                <input
                  value={deleteConfirmText}
                  onChange={(event) => setDeleteConfirmText(event.target.value)}
                  placeholder="Type DELETE"
                  autoComplete="off"
                />
              </label>
            </div>
            {deleteError && <div className="project-delete-modal-error" role="alert"><XCircle size={15} /><span>{deleteError}</span></div>}
            <div className="project-delete-modal-actions">
              <button type="button" className="secondary-button" onClick={() => setDeleteOpen(false)} disabled={deletingAccount}>Cancel</button>
              <button
                type="button"
                className="project-delete-confirm"
                onClick={() => void handleDeleteAccount()}
                disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
              >
                {deletingAccount ? <LoaderCircle size={14} className="auth-spinner" /> : <XCircle size={14} />}
                <span>{deletingAccount ? 'Deleting…' : 'Delete permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
