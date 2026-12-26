'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SectionPage } from './components/section-page'
import { AdminDashboard } from './components/admin-dashboard'
import { ProjectRuntimeIcon } from './components/project-runtime-icon'
import { backend, Build, buildTargetLabel, normalizeWorkspace, UnauthorizedError, User, Workspace } from '../lib/api'
import { useVisiblePolling } from './hooks/use-visible-polling'
import './section-pages.css'
import './cicd-flow.css'
import './build-details.css'
import './project-details.css'
import './admin-dashboard.css'
import './preview-page.css'
import './light-theme.css'
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, Box, Check, ChevronDown,
  CircleHelp, Clock3, CloudOff, Command, Cpu, ExternalLink, GitBranch, GitCommitHorizontal,
  Layers3, LayoutDashboard, LogOut, Menu, MonitorCog, MonitorPlay, Moon, MoreHorizontal, Plus, Search,
  Building2, RefreshCw, Settings2, ShieldCheck, Smartphone, Sparkles, Sun, Terminal, UserCog, UserPlus, X, Zap,
} from 'lucide-react'

const knownPages = ['Overview', 'Projects', 'Builds', 'Workflows', 'Artifacts', 'Previews', 'Deployments', 'Admin', 'Emulator operations', 'Settings', 'Profile', 'Members', 'Integrations', 'Code signing', 'Security', 'Build defaults', 'Notifications', 'Plans', 'Docs', 'Status', 'Changelog', 'New project', 'New build', 'New workflow', 'New deployment', 'Build details', 'Workflow details', 'Artifact details', 'Project details', 'Store connections', 'Release details', 'Invite member']

function StatusPill({ status }: { status: Build['status'] }) {
  return <span className={`status-pill status-${status.toLowerCase()}`}><span className="status-dot" />{status}</span>
}

function initials(name: string) { return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() }

function WorkspaceLoadingSkeleton() {
  return <div className="app-shell workspace-loading-skeleton" aria-busy="true" aria-label="Loading workspace">
    <aside className="sidebar skeleton-sidebar">
      <div className="brand-row"><div className="brand-mark"><Command size={18} /></div><span className="brand-name">smart<span>builder</span></span></div>
      <div className="skeleton-workspace-card"><span className="skeleton-shimmer skeleton-square" /><span className="skeleton-stack"><i className="skeleton-shimmer skeleton-line skeleton-line-medium" /><i className="skeleton-shimmer skeleton-line skeleton-line-short" /></span></div>
      <div className="skeleton-nav">
        {[4, 2, 1].map((count, groupIndex) => <div className="skeleton-nav-group" key={groupIndex}>
          <i className="skeleton-shimmer skeleton-line skeleton-line-label" />
          {Array.from({ length: count }, (_, index) => <div className="skeleton-nav-row" key={index}><i className="skeleton-shimmer skeleton-nav-icon" /><i className="skeleton-shimmer skeleton-line skeleton-line-nav" /></div>)}
        </div>)}
      </div>
      <div className="skeleton-sidebar-bottom"><div className="skeleton-shimmer skeleton-usage" /><div className="skeleton-profile"><i className="skeleton-shimmer skeleton-avatar" /><span className="skeleton-stack"><i className="skeleton-shimmer skeleton-line skeleton-line-medium" /><i className="skeleton-shimmer skeleton-line skeleton-line-short" /></span></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar skeleton-topbar"><div className="skeleton-topbar-left"><i className="skeleton-shimmer skeleton-line skeleton-breadcrumb" /><i className="skeleton-shimmer skeleton-line skeleton-breadcrumb-current" /></div><div className="skeleton-topbar-actions"><i className="skeleton-shimmer skeleton-search" /><i className="skeleton-shimmer skeleton-topbar-icon" /><i className="skeleton-shimmer skeleton-topbar-icon" /></div></header>
      <div className="content-wrap skeleton-content">
        <section className="skeleton-page-heading"><i className="skeleton-shimmer skeleton-line skeleton-eyebrow" /><i className="skeleton-shimmer skeleton-line skeleton-title" /><i className="skeleton-shimmer skeleton-line skeleton-copy" /></section>
        <div className="skeleton-setup-layout">
          <section className="skeleton-panel skeleton-checklist-panel">
            <div className="skeleton-panel-heading"><i className="skeleton-shimmer skeleton-line skeleton-heading-line" /><i className="skeleton-shimmer skeleton-line skeleton-copy" /></div>
            {[0, 1, 2].map((step) => <div className="skeleton-step" key={step}><i className="skeleton-shimmer skeleton-step-number" /><span className="skeleton-stack"><i className="skeleton-shimmer skeleton-line skeleton-step-title" /><i className="skeleton-shimmer skeleton-line skeleton-step-copy" />{step < 2 && <i className="skeleton-shimmer skeleton-step-action" />}</span></div>)}
          </section>
          <section className="skeleton-panel skeleton-form-panel">
            <i className="skeleton-shimmer skeleton-line skeleton-heading-line" /><i className="skeleton-shimmer skeleton-line skeleton-form-copy" />
            {[0, 1, 2, 3].map((field) => <div className="skeleton-field" key={field}><i className="skeleton-shimmer skeleton-line skeleton-field-label" /><i className="skeleton-shimmer skeleton-input" /></div>)}
            <div className="skeleton-form-actions"><i className="skeleton-shimmer skeleton-button skeleton-button-small" /><i className="skeleton-shimmer skeleton-button skeleton-button-primary" /></div>
          </section>
        </div>
      </div>
    </main>
    <span className="sr-only">Loading workspace</span>
  </div>
}

function ServiceUnavailableState({ onRetry }: { onRetry: () => void }) {
  return <main className="service-unavailable-page">
    <section className="service-unavailable-card" role="alert" aria-live="assertive">
      <div className="service-unavailable-brand"><span className="brand-mark"><Command size={18} /></span><span className="brand-name">smart<span>builder</span></span></div>
      <div className="service-unavailable-icon"><CloudOff size={25} strokeWidth={1.7} /></div>
      <span className="service-unavailable-status"><i /> Temporary interruption</span>
      <h1>We couldn&apos;t load your workspace</h1>
      <p>SmartBuilder is having trouble connecting right now. Your projects and build history are safe.</p>
      <button type="button" className="service-unavailable-retry" onClick={onRetry}>Try again <RefreshCw size={15} /></button>
      <small>If this continues, wait a few minutes and try again.</small>
    </section>
  </main>
}

function Sidebar({ active, user, workspace, onNavigate, mobileOpen, onClose, onSignOut }: { active: string; user: User; workspace: Workspace; onNavigate: (label: string) => void; mobileOpen: boolean; onClose: () => void; onSignOut: () => void }) {
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false)
  const workspaceMenuRef = useRef<HTMLDivElement>(null)
  const navGroups = [
    { title: 'WORKSPACE', items: [{ label: 'Overview', icon: LayoutDashboard }, { label: 'Projects', icon: Layers3, count: String(workspace.projects.length) }, { label: 'Builds', icon: Activity }, { label: 'Workflows', icon: GitBranch }] },
    { title: 'DELIVERY', items: [{ label: 'Artifacts', icon: Box }, { label: 'Previews', icon: MonitorPlay }, { label: 'Deployments', icon: ArrowUpRight }] },
  ]
  const percent = Math.min(100, Math.round(workspace.used_minutes / Math.max(1, workspace.total_minutes) * 100))
  useEffect(() => {
    if (!workspaceMenuOpen) return
    function closeMenu(event: PointerEvent) {
      if (!workspaceMenuRef.current?.contains(event.target as Node)) setWorkspaceMenuOpen(false)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setWorkspaceMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeMenu)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeMenu)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [workspaceMenuOpen])

  const [confirmSignOut, setConfirmSignOut] = useState(false)

  function selectWorkspaceAction(destination: 'Members' | 'Plans') {
    setWorkspaceMenuOpen(false)
    onNavigate(destination)
    onClose()
  }

  return <>{mobileOpen && <button className="mobile-scrim" onClick={onClose} aria-label="Close menu"><X size={18} /></button>}<aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
    <div className="brand-row"><div className="brand-mark"><Command size={18} /></div><span className="brand-name">smart<span>builder</span></span><button className="icon-button sidebar-close" onClick={onClose}><X size={17} /></button></div>
    <div className="workspace-menu-wrap" ref={workspaceMenuRef}>
      <button className={`workspace-switch ${workspaceMenuOpen ? 'workspace-switch-open' : ''}`} onClick={() => setWorkspaceMenuOpen((open) => !open)} aria-haspopup="menu" aria-expanded={workspaceMenuOpen} aria-controls="workspace-account-menu"><div className="workspace-avatar">{workspace.settings.name[0] ?? 'S'}</div><span className="workspace-label"><strong>{workspace.settings.name}</strong><small>{workspace.plan} plan</small></span><ChevronDown size={15} /></button>
      {workspaceMenuOpen && <div className="workspace-account-menu" id="workspace-account-menu" role="menu" aria-label="Workspace actions">
        <div className="workspace-menu-heading"><span>Workspace</span><small>{workspace.plan} plan</small></div>
        <button type="button" role="menuitem" onClick={() => selectWorkspaceAction('Members')}><span className="workspace-menu-icon"><UserPlus size={15} /></span><span><strong>Add a team</strong><small>Invite people to this workspace</small></span><ArrowRight size={14} /></button>
        <button type="button" role="menuitem" onClick={() => selectWorkspaceAction('Plans')}><span className="workspace-menu-icon workspace-menu-icon-accent"><Building2 size={15} /></span><span><strong>Migrate to Team account</strong><small>Upgrade this personal workspace</small></span><ArrowRight size={14} /></button>
      </div>}
    </div>
    <div className="nav-scroll">{navGroups.map((group) => <div className="nav-group" key={group.title}><p className="nav-heading">{group.title}</p>{group.items.map(({ label, icon: Icon, count }) => <button key={label} className={`nav-item ${active === label ? 'nav-active' : ''}`} onClick={() => { onNavigate(label); onClose() }}><Icon size={17} /><span>{label}</span>{count && <span className="nav-count">{count}</span>}</button>)}</div>)}{user.role === 'admin' && <div className="nav-group"><p className="nav-heading">ADMINISTRATION</p><button className={`nav-item ${active === 'Admin' ? 'nav-active' : ''}`} onClick={() => { onNavigate('Admin'); onClose() }}><UserCog size={17} /><span>People &amp; access</span></button><button className={`nav-item ${active === 'Emulator operations' ? 'nav-active' : ''}`} onClick={() => { onNavigate('Emulator operations'); onClose() }}><MonitorCog size={17} /><span>Emulator operations</span></button></div>}<div className="nav-group"><p className="nav-heading">PREFERENCES</p><button className={`nav-item ${['Settings', 'Members', 'Security', 'Build defaults', 'Notifications'].includes(active) ? 'nav-active' : ''}`} onClick={() => { onNavigate('Settings'); onClose() }}><Settings2 size={17} /><span>Settings</span></button><button className={`nav-item ${active === 'Docs' ? 'nav-active' : ''}`} onClick={() => { onNavigate('Docs'); onClose() }}><CircleHelp size={17} /><span>Documentation</span></button></div></div>
    <div className="sidebar-bottom"><div className="usage-card"><div className="usage-heading"><span>Build minutes</span><span>{percent}%</span></div><div className="usage-track"><div className="usage-value" style={{ width: `${percent}%` }} /></div><p>{workspace.used_minutes} <span>of {workspace.total_minutes} min used</span></p><button onClick={() => onNavigate('Plans')}>View plans <ArrowRight size={13} /></button></div><div className="profile-row"><div className="profile-avatar">{initials(user.name)}</div><span><strong>{user.name}</strong><small>{user.email}</small></span><button className="icon-button" onClick={() => setConfirmSignOut(true)} aria-label="Log out"><LogOut size={17} /></button></div></div>
    {confirmSignOut && (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signout-dialog-title"
        style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'grid', placeItems: 'center', background: 'rgba(0, 0, 0, 0.6)', padding: '16px' }}
        onClick={() => setConfirmSignOut(false)}
      >
        <div
          style={{ width: '100%', maxWidth: '380px', borderRadius: '14px', border: '1px solid var(--border, #2a3138)', background: 'var(--surface, #11161b)', padding: '20px', boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)' }}
          onClick={(event) => event.stopPropagation()}
        >
          <h3 id="signout-dialog-title" style={{ margin: '0 0 8px', fontSize: '16px' }}>Sign out of SmartBuilder?</h3>
          <p style={{ margin: '0 0 18px', fontSize: '13px', opacity: 0.78 }}>You will need to sign in again to access your workspace.</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" className="secondary-button" onClick={() => setConfirmSignOut(false)}>Cancel</button>
            <button type="button" className="primary-button" onClick={() => { setConfirmSignOut(false); onSignOut() }}>Sign out</button>
          </div>
        </div>
      </div>
    )}
  </aside></>
}

export default function DashboardPage() {
  const router = useRouter()
  const [active, setActive] = useState('Overview')
  const [filter, setFilter] = useState('All builds')
  const [query, setQuery] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [user, setUser] = useState<User | null>(null)
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [loadError, setLoadError] = useState('')
  const [selectedBuildID, setSelectedBuildID] = useState<string | null>(null)
  const [selectedProjectID, setSelectedProjectID] = useState<string | null>(null)
  const [visitedPages, setVisitedPages] = useState<string[]>(['Overview'])
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')

  useEffect(() => {
    const saved = window.localStorage.getItem('smartbuilder_theme')
    const next = saved === 'light' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
  }, [])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    window.localStorage.setItem('smartbuilder_theme', next)
  }
  const activeRef = useRef(active)
  const scrollPositionsRef = useRef<Record<string, number>>({})
  const shouldRestoreScrollRef = useRef(false)

  useEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => { window.history.scrollRestoration = previous }
  }, [])

  useLayoutEffect(() => {
    activeRef.current = active
    setVisitedPages((pages) => pages.includes(active) ? pages : [...pages, active])
    if (!shouldRestoreScrollRef.current) return
    shouldRestoreScrollRef.current = false
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: scrollPositionsRef.current[active] ?? 0, behavior: 'instant' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [active])

  function activatePage(label: string) {
    const current = activeRef.current
    if (current === label) return
    scrollPositionsRef.current[current] = window.scrollY
    shouldRestoreScrollRef.current = true
    activeRef.current = label
    setActive(label)
  }

  useEffect(() => {
    function syncPageFromUrl() {
      const page = new URLSearchParams(window.location.search).get('page') ?? 'overview'
      activatePage(knownPages.find((known) => known.toLowerCase().replace(/\s+/g, '-') === page) ?? 'Overview')
      setSelectedBuildID(new URLSearchParams(window.location.search).get('build'))
      setSelectedProjectID(new URLSearchParams(window.location.search).get('project'))
    }
    syncPageFromUrl(); window.addEventListener('popstate', syncPageFromUrl)
    return () => window.removeEventListener('popstate', syncPageFromUrl)
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [session, workspaceResult] = await Promise.all([backend.session(), backend.workspace()])
        if (!cancelled) { setUser(session.user); setWorkspace(normalizeWorkspace(workspaceResult.workspace)) }
      } catch (error) {
        if (cancelled) return
        if (error instanceof UnauthorizedError) { router.replace('/sign-in'); return }
        setLoadError(error instanceof Error ? error.message : 'Could not connect to the backend.')
      }
    }
    load(); return () => { cancelled = true }
  }, [router])

  useEffect(() => {
    if (!user || !['Admin', 'Emulator operations'].includes(active) || user.role === 'admin') return
    activatePage('Overview')
    window.history.replaceState({ page: 'Overview' }, '', '/')
  }, [active, user])

  const hasLiveBuilds = workspace?.builds.some((build) => build.status === 'Queued' || build.status === 'Running') ?? false
  useVisiblePolling(async () => {
    try {
      const result = await backend.workspace()
      setWorkspace(normalizeWorkspace(result.workspace))
    } catch (error) {
      if (error instanceof UnauthorizedError) router.replace('/sign-in')
    }
  }, hasLiveBuilds ? 4000 : null, { immediate: false })

  const builds = workspace?.builds ?? []
  const filteredBuilds = useMemo(() => builds.filter((build) => (filter === 'All builds' || build.status === filter) && `${build.app} ${build.branch} ${build.commit}`.toLowerCase().includes(query.toLowerCase())), [builds, filter, query])

  async function signOut() {
    try { await backend.logout() } finally { router.replace('/sign-in'); router.refresh() }
  }
  async function retryWorkspaceLoad() {
    setLoadError('')
    try {
      const [session, workspaceResult] = await Promise.all([backend.session(), backend.workspace()])
      setUser(session.user)
      setWorkspace(normalizeWorkspace(workspaceResult.workspace))
    } catch (error) {
      if (error instanceof UnauthorizedError) { router.replace('/sign-in'); return }
      setLoadError(error instanceof Error ? error.message : 'Service unavailable')
    }
  }
  function showNotice(message: string) { setNotice(message); window.setTimeout(() => setNotice(''), 3200) }
  function updateWorkspace(nextWorkspace: Workspace) { setWorkspace(normalizeWorkspace(nextWorkspace)) }
  function navigate(label: string) {
    activatePage(label); setNotice('')
    const page = label === 'Overview' ? '' : `?page=${encodeURIComponent(label.toLowerCase().replace(/\s+/g, '-'))}`
    window.history.pushState({ page: label }, '', `/${page}`)
  }
  function openBuild(buildID: string) {
    setSelectedBuildID(buildID); activatePage('Build details'); setNotice('')
    window.history.pushState({ page: 'Build details', build: buildID }, '', `/?page=build-details&build=${encodeURIComponent(buildID)}`)
  }
  function openProject(projectID: string) {
    setSelectedProjectID(projectID); activatePage('Project details'); setNotice('')
    window.history.pushState({ page: 'Project details', project: projectID }, '', `/?page=project-details&project=${encodeURIComponent(projectID)}`)
  }

  if (loadError) return <ServiceUnavailableState onRetry={retryWorkspaceLoad} />
  if (!user || !workspace) return <WorkspaceLoadingSkeleton />

  const succeeded = builds.filter((build) => build.status === 'Succeeded').length
  const successRate = builds.length ? Math.round(succeeded / builds.length * 100) : 0
  const readyProjects = workspace.projects.filter((project) => project.cicd_ready)
  const firstName = user.name.split(' ')[0]
  return <div className="app-shell">
    <Sidebar active={active} user={user} workspace={workspace} onNavigate={navigate} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} onSignOut={signOut} />
    <main className="main-area"><header className={`topbar ${mobileSearchOpen ? 'topbar-search-open' : ''}`}>
      {mobileSearchOpen ? (
        <form className="topbar-mobile-search" onSubmit={(event) => { event.preventDefault(); setMobileSearchOpen(false); navigate('Builds') }}>
          <Search size={15} />
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search builds..."
            aria-label="Search builds"
          />
          <button type="button" className="icon-button" onClick={() => setMobileSearchOpen(false)} aria-label="Close search"><X size={17} /></button>
        </form>
      ) : (
        <>
          <div className="topbar-left"><button className="icon-button menu-toggle" onClick={() => setMobileOpen(true)}><Menu size={19} /></button><span className="breadcrumb-muted">Workspace</span><span className="breadcrumb-divider">/</span><span className="breadcrumb-current">{active}</span></div>
          <div className="topbar-actions"><button type="button" className="search-trigger" onClick={() => { if (window.innerWidth <= 760) setMobileSearchOpen(true); else navigate('Builds') }} aria-label="Search builds"><Search size={15} /><span>Search builds...</span><kbd>⌘ K</kbd></button><span className="topbar-separator" /><button type="button" className="icon-button theme-toggle" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button><button className="icon-button notification-button" onClick={() => navigate('Notifications')}><Bell size={17} /><i /></button><button className="help-button" onClick={() => navigate('Docs')}><CircleHelp size={17} /></button><button className="primary-button topbar-create-btn" onClick={() => navigate('New build')}><Plus size={14} /><span>Create</span></button></div>
        </>
      )}
    </header>
      <div className="content-wrap"><div className="page-cache-entry" hidden={active !== 'Overview'}>
        <div className="ov-page">
          <section className="ov-bento-row">
            <article className="ov-bento-hero">
              <div className="ov-bento-hero-top">
                <div>
                  <h1>Good to see you, {firstName}</h1>
                  <p>Workspace overview · {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                </div>
                <span className="ov-plan-pill">{workspace.plan}</span>
              </div>
              <div className="ov-bento-stats" aria-label="Workspace metrics">
                <div className="ov-stat">
                  <span className="ov-stat-label">Total builds</span>
                  <strong className="ov-stat-value">{builds.length}</strong>
                  <small>stored</small>
                </div>
                <div className="ov-stat">
                  <span className="ov-stat-label">Success rate</span>
                  <strong className="ov-stat-value">{successRate}<span>%</span></strong>
                  <small>history</small>
                </div>
                <div className="ov-stat">
                  <span className="ov-stat-label">Running now</span>
                  <strong className="ov-stat-value">{builds.filter((b) => b.status === 'Running' || b.status === 'Queued').length}</strong>
                  <small>active</small>
                </div>
                <div className="ov-stat">
                  <span className="ov-stat-label">CI/CD ready</span>
                  <strong className="ov-stat-value">{readyProjects.length}<span> / {workspace.projects.length}</span></strong>
                  <small>projects</small>
                </div>
              </div>
            </article>

            <article className="ov-bento-launch">
              <div className="ov-bento-launch-copy">
                <h2>Ship a new build.</h2>
                <p>Dispatch Android or iOS builds on your runner or SmartBuilder&apos;s.</p>
              </div>
              <div className="ov-bento-launch-bar">
                <button type="button" className="ov-launch-input" onClick={() => navigate('Builds')}>
                  <Search size={14} />
                  <span>Jump to builds or logs…</span>
                </button>
                <div className="ov-launch-actions">
                  <button className="secondary-button" onClick={() => navigate('New project')}><Plus size={14} /> Repo</button>
                  <button className="primary-button" onClick={() => navigate('New build')}><Zap size={14} fill="currentColor" /> Build</button>
                </div>
              </div>
            </article>
          </section>

          <section className="ov-section">
            <div className="ov-section-head">
              <div>
                <div className="ov-section-title"><h2>Projects</h2><span className="ov-count">{workspace.projects.length}</span></div>
                <p>Connected repositories and their CI/CD status.</p>
              </div>
              <button className="text-button" onClick={() => navigate('Projects')}>All projects <ArrowRight size={14} /></button>
            </div>
            <div className="ov-project-grid">
              {workspace.projects.slice(0, 3).map((project) => (
                <article
                  className="ov-project-card"
                  key={project.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => openProject(project.id)}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openProject(project.id) } }}
                >
                  <div className="ov-project-top">
                    <ProjectRuntimeIcon runtime={project.runtime} />
                    <span className={`ov-project-badge ${project.cicd_ready ? 'is-ready' : 'is-pending'}`}>
                      {project.cicd_ready ? 'Ready' : 'Setup'}
                    </span>
                  </div>
                  <div className="ov-project-body">
                    <h3>{project.name}</h3>
                    <p className="ov-project-repo"><GitBranch size={12} /><span>{project.repo}</span></p>
                  </div>
                  <div className="ov-project-foot">
                    <span>{project.platform}</span>
                    <span className="ov-project-runtime">{project.runtime}</span>
                  </div>
                </article>
              ))}
              <button className="ov-add-project" onClick={() => navigate('New project')}>
                <span className="ov-add-icon"><Plus size={18} /></span>
                <strong>Add a project</strong>
                <span>Connect a GitHub repository</span>
              </button>
            </div>
          </section>

          <section className="ov-section">
            <div className="ov-section-head">
              <div>
                <div className="ov-section-title"><h2>Recent builds</h2><span className="ov-count">{builds.length}</span></div>
                <p>Latest activity across your projects.</p>
              </div>
              <button className="text-button" onClick={() => navigate('Builds')}>View all builds <ArrowRight size={14} /></button>
            </div>
            <div className="ov-builds-card">
              <div className="ov-builds-toolbar">
                <div className="ov-filter-tabs">
                  {['All builds', 'Succeeded', 'Running', 'Failed'].map((name) => (
                    <button key={name} className={`ov-filter-tab ${filter === name ? 'is-active' : ''}`} onClick={() => setFilter(name)}>{name}</button>
                  ))}
                </div>
                <label className="ov-search">
                  <Search size={14} />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter builds..." />
                </label>
              </div>
              <div className="ov-table-wrap">
                <table className="ov-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Branch / Commit</th>
                      <th>Target</th>
                      <th>Status</th>
                      <th>Duration</th>
                      <th>Started</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBuilds.slice(0, 6).map((build) => {
                      const project = workspace.projects.find((item) => item.id === build.project_id)
                      return (
                      <tr key={build.id} className="ov-table-row" onClick={() => openBuild(build.id)}>
                        <td>
                          <div className="ov-build-project">
                            <ProjectRuntimeIcon runtime={project?.runtime} />
                            <strong>{build.app}</strong>
                          </div>
                        </td>
                        <td>
                          <div className="ov-branch-cell">
                            <span><GitBranch size={12} /> {build.branch}</span>
                            <code className="ov-commit">{build.commit}</code>
                          </div>
                        </td>
                        <td><span className="ov-target-cell">{buildTargetLabel(build)}</span></td>
                        <td><StatusPill status={build.status} /></td>
                        <td className="ov-mono">{build.duration}</td>
                        <td className="ov-muted">{build.time}</td>
                        <td className="ov-action-cell">
                          <button
                            className="icon-button row-more"
                            onClick={(event) => { event.stopPropagation(); openBuild(build.id) }}
                            aria-label={`View ${build.app} build steps`}
                          >
                            <ArrowRight size={15} />
                          </button>
                        </td>
                      </tr>
                      )
                    })}
                  </tbody>
                </table>
                {filteredBuilds.length === 0 && (
                  <div className="empty-builds">
                    <Layers3 size={17} />
                    <span>{builds.length === 0 ? 'No builds yet. Connect a project to get started.' : 'No builds match your filters.'}</span>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
      {visitedPages.filter((page) => page !== 'Overview').map((page) => <div className="page-cache-entry" hidden={active !== page} key={page}>
        {['Admin', 'Emulator operations'].includes(page) && user.role === 'admin'
          ? <AdminDashboard currentUser={user} onNotice={showNotice} initialView={page === 'Emulator operations' ? 'emulator' : 'people'} onViewChange={(view) => navigate(view === 'emulator' ? 'Emulator operations' : 'Admin')} />
          : <SectionPage active={page} workspace={workspace} selectedBuildID={selectedBuildID} selectedProjectID={selectedProjectID} onOpenBuild={openBuild} onOpenProject={openProject} onNavigate={navigate} onWorkspaceChange={updateWorkspace} onNotice={showNotice} isAdmin={user.role === 'admin'} isPageVisible={active === page} />}
      </div>)}
        <footer className="page-footer"><span>© 2026 SmartBuilder</span><span className="footer-links"><button onClick={() => navigate('Docs')}>Documentation <ExternalLink size={12} /></button><span>·</span><button onClick={() => navigate('Status')}>System status</button></span><span className="footer-version">API v1</span></footer>
      </div>{notice && <div className="toast-message" role="status"><Check size={16} />{notice}</div>}
    </main>
  </div>
}
