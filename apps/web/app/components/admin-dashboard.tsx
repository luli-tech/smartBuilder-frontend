'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, Ban, Check, ChevronLeft, ChevronRight, Clock3, FolderGit2,
  MonitorCog, RefreshCw, Search, ShieldCheck, UserCog, Users, X,
} from 'lucide-react'
import { AdminOverview, AdminUser, backend, User, UserRole } from '../../lib/api'
import { EmulatorOperations } from './emulator-operations'

type Props = {
  currentUser: User
  onNotice: (message: string) => void
  initialView?: 'people' | 'emulator'
  onViewChange?: (view: 'people' | 'emulator') => void
}

const emptyOverview: AdminOverview = {
  total_users: 0,
  active_users: 0,
  suspended_users: 0,
  administrators: 0,
  projects: 0,
  builds: 0,
  used_build_minutes: 0,
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?'
}

function joinedDate(value: string) {
  if (!value) return 'Unknown'
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
}

function AdminSkeleton() {
  return <div className="admin-skeleton" aria-label="Loading administration dashboard" aria-busy="true">
    <div className="admin-skeleton-metrics">{Array.from({ length: 4 }, (_, index) => <i key={index} />)}</div>
    <div className="admin-skeleton-table">{Array.from({ length: 6 }, (_, index) => <i key={index} />)}</div>
  </div>
}

export function AdminDashboard({ currentUser, onNotice, initialView = 'people', onViewChange }: Props) {
  const [view, setView] = useState<'people' | 'emulator'>(initialView)
  const [overview, setOverview] = useState<AdminOverview>(emptyOverview)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [selectedID, setSelectedID] = useState<string | null>(null)
  const [draftRole, setDraftRole] = useState<UserRole>('user')
  const [confirmSuspend, setConfirmSuspend] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const selectedUser = useMemo(() => users.find((account) => account.id === selectedID) ?? null, [selectedID, users])

  function selectView(next: 'people' | 'emulator') {
    setView(next)
    onViewChange?.(next)
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const loadUsers = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    else setRefreshing(true)
    setError('')
    try {
      const [summary, accounts] = await Promise.all([
        backend.adminOverview(),
        backend.adminUsers({ q: debouncedSearch, role, status, page, limit: 20 }),
      ])
      setOverview(summary)
      setUsers(accounts.users)
      setTotal(accounts.total)
      setTotalPages(accounts.total_pages)
      if (accounts.total_pages > 0 && page > accounts.total_pages) setPage(accounts.total_pages)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load administrator data.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [debouncedSearch, page, role, status])

  useEffect(() => {
    if (view === 'people') void loadUsers()
  }, [loadUsers, view])

  function openUser(account: AdminUser) {
    setSelectedID(account.id)
    setDraftRole(account.role)
    setConfirmSuspend(false)
  }

  function replaceUser(account: AdminUser) {
    setUsers((current) => current.map((item) => item.id === account.id ? account : item))
  }

  async function saveRole() {
    if (!selectedUser || draftRole === selectedUser.role) return
    setSaving(true)
    setError('')
    try {
      const updated = await backend.updateAdminUserRole(selectedUser.id, draftRole)
      replaceUser(updated)
      setOverview((current) => ({
        ...current,
        administrators: current.administrators + (updated.role === 'admin' ? 1 : -1),
      }))
      onNotice(`${updated.name}'s role was updated.`)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not update this role.')
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus() {
    if (!selectedUser) return
    const nextStatus = selectedUser.status === 'active' ? 'suspended' : 'active'
    if (nextStatus === 'suspended' && !confirmSuspend) {
      setConfirmSuspend(true)
      return
    }
    setSaving(true)
    setError('')
    try {
      const updated = await backend.updateAdminUserStatus(selectedUser.id, nextStatus)
      replaceUser(updated)
      setOverview((current) => ({
        ...current,
        active_users: current.active_users + (updated.status === 'active' ? 1 : -1),
        suspended_users: current.suspended_users + (updated.status === 'suspended' ? 1 : -1),
      }))
      setConfirmSuspend(false)
      onNotice(updated.status === 'active' ? `${updated.name}'s access was restored.` : `${updated.name}'s access was suspended.`)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not update this account.')
    } finally {
      setSaving(false)
    }
  }

  return <section className="admin-page">
    <header className="admin-header">
      <div>
        <div className="eyebrow"><span className="live-indicator" /> PLATFORM / ADMINISTRATION</div>
        <h1>{view === 'people' ? 'People & access' : 'Emulator operations'}</h1>
        <p>{view === 'people' ? 'Manage everyone using SmartBuilder, their access, and platform activity.' : 'Monitor and safely control the Android emulator host without opening a terminal.'}</p>
      </div>
      {view === 'people' && <button className="secondary-button admin-refresh" type="button" onClick={() => void loadUsers(true)} disabled={refreshing}>
        <RefreshCw size={15} className={refreshing ? 'spin' : ''} /> Refresh
      </button>}
    </header>

    <nav className="admin-tabs" aria-label="Administration sections">
      <button type="button" className={view === 'people' ? 'active' : ''} onClick={() => selectView('people')}><Users size={15} /> People &amp; access</button>
      <button type="button" className={view === 'emulator' ? 'active' : ''} onClick={() => { setSelectedID(null); selectView('emulator') }}><MonitorCog size={15} /> Emulator operations</button>
    </nav>

    {view === 'emulator' ? <EmulatorOperations onNotice={onNotice} /> : loading ? <AdminSkeleton /> : <>
      <div className="admin-metrics">
        <article><span><Users size={17} /></span><div><small>Total people</small><strong>{overview.total_users}</strong><p>{overview.active_users} active</p></div></article>
        <article><span><ShieldCheck size={17} /></span><div><small>Administrators</small><strong>{overview.administrators}</strong><p>Full platform access</p></div></article>
        <article><span><FolderGit2 size={17} /></span><div><small>Projects</small><strong>{overview.projects}</strong><p>{overview.builds} builds dispatched</p></div></article>
        <article><span><Clock3 size={17} /></span><div><small>Build usage</small><strong>{overview.used_build_minutes}</strong><p>Minutes used</p></div></article>
      </div>

      <div className="admin-panel">
        <div className="admin-panel-heading">
          <div><h2>Platform users</h2><p>{total} {total === 1 ? 'account' : 'accounts'} found</p></div>
          <div className="admin-filters">
            <label className="admin-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" /></label>
            <select aria-label="Filter by role" value={role} onChange={(event) => { setRole(event.target.value); setPage(1) }}><option value="">All roles</option><option value="admin">Administrators</option><option value="user">Users</option></select>
            <select aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select>
          </div>
        </div>

        {error && <div className="admin-error" role="alert"><Ban size={16} /><span>{error}</span><button type="button" onClick={() => void loadUsers(true)}>Try again</button></div>}

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>PERSON</th><th>PLAN</th><th>USAGE</th><th>ROLE</th><th>STATUS</th><th>JOINED</th><th /></tr></thead>
            <tbody>{users.map((account) => <tr key={account.id} onClick={() => openUser(account)}>
              <td><div className="admin-person"><span>{initials(account.name)}</span><div><strong>{account.name}</strong><small>{account.email}</small></div></div></td>
              <td><span className="admin-plan">{account.plan}</span></td>
              <td><strong>{account.projects}</strong> projects <small>· {account.builds} builds · {account.used_minutes} min</small></td>
              <td><span className={`admin-role role-${account.role}`}>{account.role === 'admin' && <ShieldCheck size={12} />}{account.role}</span></td>
              <td><span className={`admin-status status-${account.status}`}><i />{account.status}</span></td>
              <td>{joinedDate(account.created_at)}</td>
              <td><button type="button" onClick={(event) => { event.stopPropagation(); openUser(account) }} aria-label={`Manage ${account.name}`}><UserCog size={16} /></button></td>
            </tr>)}</tbody>
          </table>
          {!users.length && !error && <div className="admin-empty"><Users size={20} /><strong>No people found</strong><p>Try changing your search or filters.</p></div>}
        </div>

        <div className="admin-pagination">
          <span>Page {totalPages ? page : 0} of {totalPages}</span>
          <div><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={15} /> Previous</button><button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Next <ChevronRight size={15} /></button></div>
        </div>
      </div>
    </>}

    {view === 'people' && selectedUser && <div className="admin-drawer-layer" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setSelectedID(null) }}>
      <aside className="admin-drawer" role="dialog" aria-modal="true" aria-labelledby="admin-user-title">
        <div className="admin-drawer-head"><div><span>Manage account</span><h2 id="admin-user-title">{selectedUser.name}</h2></div><button type="button" onClick={() => setSelectedID(null)} aria-label="Close account details"><X size={18} /></button></div>
        <div className="admin-drawer-profile"><span>{initials(selectedUser.name)}</span><div><strong>{selectedUser.name}</strong><p>{selectedUser.email}</p><small>Joined {joinedDate(selectedUser.created_at)}</small></div></div>
        <div className="admin-account-stats"><div><small>Projects</small><strong>{selectedUser.projects}</strong></div><div><small>Builds</small><strong>{selectedUser.builds}</strong></div><div><small>Minutes</small><strong>{selectedUser.used_minutes}</strong></div></div>
        <div className="admin-drawer-section"><label htmlFor="admin-role">Platform role</label><p>Administrators can manage all SmartBuilder accounts.</p><select id="admin-role" value={draftRole} disabled={selectedUser.id === currentUser.id || saving} onChange={(event) => setDraftRole(event.target.value as UserRole)}><option value="user">User</option><option value="admin">Administrator</option></select><button className="primary-button" type="button" disabled={selectedUser.id === currentUser.id || saving || draftRole === selectedUser.role} onClick={() => void saveRole()}>{saving ? 'Saving…' : 'Save role'}</button></div>
        <div className="admin-drawer-section admin-access-section"><label>Account access</label><p>{selectedUser.status === 'active' ? 'Suspending blocks sign-in and all authenticated API access.' : 'This person is currently blocked from SmartBuilder.'}</p>{selectedUser.id === currentUser.id ? <div className="admin-self-note"><ShieldCheck size={15} /> Your own administrator account is protected.</div> : <button className={selectedUser.status === 'active' ? 'admin-danger-button' : 'admin-restore-button'} type="button" disabled={saving} onClick={() => void changeStatus()}>{selectedUser.status === 'active' ? (confirmSuspend ? 'Confirm suspension' : 'Suspend account') : 'Reactivate account'}</button>}{confirmSuspend && <button className="admin-cancel-confirm" type="button" onClick={() => setConfirmSuspend(false)}>Cancel</button>}</div>
      </aside>
    </div>}
  </section>
}
