export type UserRole = 'admin' | 'user'
export type UserStatus = 'active' | 'suspended'
export type User = { id: string; name: string; email: string; role: UserRole; status: UserStatus; created_at: string; updated_at: string }
export type AdminOverview = {
  total_users: number
  active_users: number
  suspended_users: number
  administrators: number
  projects: number
  builds: number
  used_build_minutes: number
}
export type AdminUser = User & {
  plan: string
  projects: number
  builds: number
  used_minutes: number
}
export type AdminUserList = { users: AdminUser[]; page: number; limit: number; total: number; total_pages: number }
export type EmulatorResourceUsage = { total_bytes: number; used_bytes: number; available_bytes: number; used_percent: number }
export type EmulatorDiagnosticSession = {
  id: string
  container_name: string
  status: string
  error?: string
  expires_at: string
  uploaded_bytes: number
  package_bytes: number
}
export type EmulatorDiagnosticContainer = {
  id: string
  name: string
  image: string
  state: string
  status: string
  managed: boolean
  session_id?: string
}
export type AdminEmulatorDiagnostics = {
  checked_at: string
  status: string
  error?: string
  uptime_seconds: number
  cpu_count: number
  load_one: number
  memory: EmulatorResourceUsage
  disk: EmulatorResourceUsage
  docker_version?: string
  kvm_available: boolean
  max_sessions: number
  active_sessions: number
  starting_sessions: number
  sessions: EmulatorDiagnosticSession[]
  containers: EmulatorDiagnosticContainer[]
}
export type AdminEmulatorHostStatus = {
  checked_at: string
  configured: boolean
  ready: boolean
  can_start: boolean
  phase: 'unconfigured' | 'stopped' | 'waking' | 'bootstrapping' | 'ready' | string
  codespace_name?: string
  codespace_state?: string
  web_url?: string
  message: string
}
export type EmulatorSessionInspection = {
  checked_at: string
  session: EmulatorDiagnosticSession
  container: {
    state: string
    restart_count: number
    oom_killed: boolean
    exit_code: number
    started_at?: string
    error?: string
    cpu_percent?: string
    memory_usage?: string
    memory_percent?: string
    pids?: string
  }
  android: {
    device_status?: string
    adb_devices: string[]
    boot_completed?: string
    kvm_access?: string
    qemu_processes: string[]
  }
  memory_events: Record<string, number>
  emulator_output: string[]
  emulator_errors: string[]
  warnings: string[]
}
export type Toolchain = {
  flutter_channel: 'stable' | 'beta' | 'master'
  flutter_version: string
  java_version: string
  node_version: string
  gradle_version: string
  android_gradle_plugin_version: string
  kotlin_version: string
}
export type ReleaseConfiguration = {
  android_signing_configured: boolean
  google_play_configured: boolean
  ios_signing_configured: boolean
  app_store_configured: boolean
  android_package_name?: string
  google_play_track?: 'internal' | 'alpha' | 'beta' | 'production'
  ios_bundle_id?: string
}
export type Project = { id: string; name: string; repo: string; platform: string; runtime: string; status: string; last: string; letter: string; color: string; workflow_file?: string; toolchain: Toolchain; release: ReleaseConfiguration; cicd_ready: boolean }
export type Build = { id: string; project_id?: string; app: string; icon: string; branch: string; commit: string; platform: string; build_mode?: 'release' | 'debug'; android_artifact?: 'aab' | 'apk' | 'both'; android_signed: boolean; ios_signed: boolean; publish: boolean; google_play_track?: string; status: 'Queued' | 'Succeeded' | 'Running' | 'Failed' | 'Canceled'; duration: string; time: string; workflow_url?: string; workflow_run_id?: number; conclusion?: string }
export type BuildStep = { name: string; status: string; conclusion?: string; number: number; started_at?: string; completed_at?: string }
export type BuildJob = { id: number; name: string; status: string; conclusion?: string; html_url?: string; started_at?: string; completed_at?: string; steps: BuildStep[] }
export type BuildDetails = { build: Build; jobs: BuildJob[] }
export type BuildStepLogs = { job_id: number; step_number: number; content: string }

export function buildTargetLabel(build: Build) {
  const platform = build.platform === 'both' ? 'iOS · Android' : build.platform === 'ios' ? 'iOS' : build.platform === 'android' ? 'Android' : build.platform
  const artifact = build.android_artifact === 'both' ? 'APK + AAB' : build.android_artifact?.toUpperCase()
  const target = artifact ? `${platform} · ${artifact}` : platform
  const mode = build.build_mode === 'debug' ? ' · Debug' : ''
  return `${target}${mode}${build.publish ? ' · Store upload' : ''}`
}
export type GitHubIntegration = {
  configured: boolean
  oauth_configured: boolean
  connected: boolean
  account?: { login: string; avatar_url?: string }
  install_url?: string
  workflow_file: string
  workflow_path: string
  required_scripts: string[]
}
export type GitHubRepository = { full_name: string; name: string; owner: string; private: boolean; html_url: string; default_branch: string }
export type WorkflowTemplate = { filename: string; path: string; content: string }
export type Workflow = { id: string; name: string; detail: string; trigger: string; runs: number; state: string }
export type ArtifactDownload = { kind: 'APK' | 'AAB' | 'IPA' | 'iOS Simulator' | 'ZIP' | 'Screenshot'; name: string; url: string }
export type Artifact = { id: string; build_id?: string; project_id?: string; repository?: string; name: string; kind: string; size: string; age: string; status: string; downloads: ArtifactDownload[]; created_at?: string; expires_at?: string }
export type PreviewScreenshot = { id: string; name: string; mime_type: string; url: string; created_at: string }
export type Preview = {
  id: string
  artifact_id: string
  project_id?: string
  build_id?: string
  name: string
  platform: 'android' | 'ios'
  provider: string
  session_id?: string
  embed_url?: string
  session_expires_at?: string
  status: string
  error?: string
  screenshots: PreviewScreenshot[]
  created_at: string
  updated_at: string
}
export type PreviewSessionEvent = { timestamp: string; level: string; source: string; message: string }
export type PreviewSessionLogs = { events: PreviewSessionEvent[]; device: string[]; device_error?: string }

export function normalizePreviewSessionLogs(logs: PreviewSessionLogs | null | undefined): PreviewSessionLogs {
  return {
    events: logs?.events ?? [],
    device: logs?.device ?? [],
    device_error: logs?.device_error,
  }
}
export type Deployment = { id: string; build_id?: string; project: string; target: string; version: string; status: string; date: string }
export type Member = { id: string; name: string; email: string; role: string }
export type Settings = {
  name: string
  slug: string
  region: string
  default_platform: string
  session_timeout: string
  build_notifications: boolean
  deploy_notifications: boolean
  weekly_summary: boolean
}

export type Workspace = {
  plan: string
  used_minutes: number
  total_minutes: number
  projects: Project[]
  builds: Build[]
  workflows: Workflow[]
  artifacts: Artifact[]
  previews: Preview[]
  deployments: Deployment[]
  members: Member[]
  settings: Settings
}

const defaultWorkspaceSettings: Settings = {
  name: 'Workspace',
  slug: 'workspace',
  region: 'us-east',
  default_platform: 'both',
  session_timeout: '12-hours',
  build_notifications: true,
  deploy_notifications: true,
  weekly_summary: true,
}

export function normalizeWorkspace(workspace: Workspace | null | undefined): Workspace {
  const source = workspace ?? ({} as Workspace)
  return {
    ...source,
    projects: source.projects ?? [],
    builds: source.builds ?? [],
    workflows: source.workflows ?? [],
    artifacts: (source.artifacts ?? []).map((artifact) => ({
      ...artifact,
      downloads: artifact.downloads ?? [],
    })),
    previews: (source.previews ?? []).map((preview) => ({
      ...preview,
      screenshots: preview.screenshots ?? [],
    })),
    deployments: source.deployments ?? [],
    members: source.members ?? [],
    settings: { ...defaultWorkspaceSettings, ...(source.settings ?? {}) },
  }
}

type APIError = {
  error?: { message?: unknown } | string
  message?: unknown
  detail?: unknown
}

function getAPIErrorMessage(body: unknown, rawBody: string, status: number): string {
  if (body && typeof body === 'object') {
    const payload = body as APIError

    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error.trim()
    }

    if (
      payload.error &&
      typeof payload.error === 'object' &&
      typeof payload.error.message === 'string' &&
      payload.error.message.trim()
    ) {
      return payload.error.message.trim()
    }

    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message.trim()
    }

    if (typeof payload.detail === 'string' && payload.detail.trim()) {
      return payload.detail.trim()
    }
  }

  const text = rawBody.trim()
  if (text && !text.startsWith('<')) {
    return text.slice(0, 500)
  }

  return `The request could not be completed (HTTP ${status}).`
}

export class UnauthorizedError extends Error {}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  const rawBody = await response.text()
  let body: unknown = {}

  if (rawBody) {
    try {
      body = JSON.parse(rawBody)
    } catch {
      body = rawBody
    }
  }

  if (!response.ok) {
    const message = getAPIErrorMessage(body, rawBody, response.status)
    if (response.status === 401) throw new UnauthorizedError(message)
    throw new Error(message)
  }
  return body as T
}

export const backend = {
  session: () => api<{ user: User; expires_at: string }>('/auth/session'),
  workspace: () => api<{ workspace: Workspace }>('/workspace'),
  buildDetails: (buildID: string) => api<{ details: BuildDetails }>(`/builds/${encodeURIComponent(buildID)}`),
  buildStepLogs: (buildID: string, jobID: number, stepNumber: number) => api<{ logs: BuildStepLogs }>(`/builds/${encodeURIComponent(buildID)}/jobs/${jobID}/steps/${stepNumber}/logs`),
  githubIntegration: () => api<{ integration: GitHubIntegration }>('/integrations/github'),
  githubWorkflowTemplate: () => api<{ template: WorkflowTemplate }>('/integrations/github/workflow-template'),
  startGitHubOAuth: () => api<{ authorize_url: string }>('/integrations/github/oauth/start', { method: 'POST', body: '{}' }),
  githubRepositories: () => api<{ repositories: GitHubRepository[] }>('/integrations/github/repositories'),
  disconnectGitHub: () => api<{ message: string }>('/integrations/github/connection', { method: 'DELETE' }),
  logout: () => api<{ message: string }>('/auth/logout', { method: 'POST', body: '{}' }),
  deleteAccount: () => api<{ message: string }>('/auth/account', { method: 'DELETE' }),
  addProject: (input: { name: string; repo: string; platform: string; runtime: string; toolchain: Toolchain; auto_setup?: boolean }) => api<{ workspace: Workspace }>('/projects', { method: 'POST', body: JSON.stringify(input) }),
  deleteProject: (projectID: string) => api<{ workspace: Workspace }>(`/projects/${encodeURIComponent(projectID)}`, { method: 'DELETE' }),
  updateProjectPlatform: (projectID: string, platform: string) => api<{ workspace: Workspace }>(`/projects/${encodeURIComponent(projectID)}/platform`, { method: 'PATCH', body: JSON.stringify({ platform }) }),
  updateProjectToolchain: (projectID: string, toolchain: Toolchain) => api<{ workspace: Workspace }>(`/projects/${encodeURIComponent(projectID)}/toolchain`, { method: 'PATCH', body: JSON.stringify({ toolchain }) }),
  configureAndroidRelease: (projectID: string, input: { keystore_base64: string; keystore_password: string; key_alias: string; key_password: string; package_name: string; google_play_service_account_json?: string; google_play_track: string }) => api<{ workspace: Workspace }>(`/projects/${encodeURIComponent(projectID)}/release/android`, { method: 'PATCH', body: JSON.stringify(input) }),
  configureIOSRelease: (projectID: string, input: { certificate_base64: string; certificate_password: string; provisioning_profile_base64: string; provisioning_profile_name: string; team_id: string; bundle_id: string; app_store_key_id?: string; app_store_issuer_id?: string; app_store_private_key_base64?: string }) => api<{ workspace: Workspace }>(`/projects/${encodeURIComponent(projectID)}/release/ios`, { method: 'PATCH', body: JSON.stringify(input) }),
  startBuild: (input: { project_id: string; branch: string; platform: string; build_mode?: 'release' | 'debug'; android_artifact?: string; publish?: boolean; google_play_track?: string; runner_mode?: 'user' | 'managed' }) => api<{ workspace: Workspace }>('/builds', { method: 'POST', body: JSON.stringify(input) }),
  deleteBuild: (buildID: string) => api<{ workspace: Workspace }>(`/builds/${encodeURIComponent(buildID)}`, { method: 'DELETE' }),
  retryBuild: (buildID: string) => api<{ workspace: Workspace }>(`/builds/${encodeURIComponent(buildID)}/retry`, { method: 'POST', body: '{}' }),
  cancelBuild: (buildID: string) => api<{ workspace: Workspace }>(`/builds/${encodeURIComponent(buildID)}/cancel`, { method: 'POST', body: '{}' }),
  syncArtifacts: () => api<{ workspace: Workspace }>('/artifacts/sync', { method: 'POST', body: '{}' }),
  createPreview: (artifactID: string) => api<{ workspace: Workspace }>('/previews', { method: 'POST', body: JSON.stringify({ artifact_id: artifactID }) }),
  deletePreview: (previewID: string) => api<{ workspace: Workspace }>(`/previews/${encodeURIComponent(previewID)}`, { method: 'DELETE' }),
  startPreviewSession: (previewID: string) => api<{ workspace: Workspace }>(`/previews/${encodeURIComponent(previewID)}/session`, { method: 'POST', body: '{}' }),
  previewSession: (previewID: string) => api<{ workspace: Workspace }>(`/previews/${encodeURIComponent(previewID)}/session`),
  previewSessionLogs: (previewID: string) => api<{ logs: PreviewSessionLogs }>(`/previews/${encodeURIComponent(previewID)}/session/logs`),
  installPreviewApp: (previewID: string) => api<{ workspace: Workspace }>(`/previews/${encodeURIComponent(previewID)}/session/install`, { method: 'POST', body: '{}' }),
  stopPreviewSession: (previewID: string) => api<{ workspace: Workspace }>(`/previews/${encodeURIComponent(previewID)}/session`, { method: 'DELETE' }),
  capturePreviewScreenshot: (previewID: string, input: { name: string }) => api<{ workspace: Workspace }>(`/previews/${encodeURIComponent(previewID)}/session/screenshots`, { method: 'POST', body: JSON.stringify(input) }),
  addWorkflow: (input: { name: string; detail: string; trigger: string }) => api<{ workspace: Workspace }>('/workflows', { method: 'POST', body: JSON.stringify(input) }),
  addDeployment: (input: { project: string; target: string; version: string }) => api<{ workspace: Workspace }>('/deployments', { method: 'POST', body: JSON.stringify(input) }),
  inviteMember: (input: { name: string; email: string; role: string }) => api<{ workspace: Workspace }>('/members', { method: 'POST', body: JSON.stringify(input) }),
  updateSettings: (settings: Settings) => api<{ workspace: Workspace }>('/settings', { method: 'PATCH', body: JSON.stringify(settings) }),
  adminOverview: () => api<AdminOverview>('/admin/overview'),
  adminUsers: (input: { q?: string; role?: string; status?: string; page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams()
    if (input.q) query.set('q', input.q)
    if (input.role) query.set('role', input.role)
    if (input.status) query.set('status', input.status)
    if (input.page) query.set('page', String(input.page))
    if (input.limit) query.set('limit', String(input.limit))
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return api<AdminUserList>(`/admin/users${suffix}`)
  },
  updateAdminUserRole: (userID: string, role: UserRole) => api<AdminUser>(`/admin/users/${encodeURIComponent(userID)}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  updateAdminUserStatus: (userID: string, status: UserStatus) => api<AdminUser>(`/admin/users/${encodeURIComponent(userID)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  adminEmulator: () => api<AdminEmulatorDiagnostics>('/admin/emulator'),
  adminEmulatorHost: () => api<AdminEmulatorHostStatus>('/admin/emulator/host'),
  startAdminEmulatorHost: () => api<AdminEmulatorHostStatus>('/admin/emulator/host/start', { method: 'POST', body: '{}' }),
  inspectAdminEmulatorSession: (sessionID: string) => api<EmulatorSessionInspection>(`/admin/emulator/sessions/${encodeURIComponent(sessionID)}/inspect`),
  cleanupAdminEmulator: () => api<AdminEmulatorDiagnostics>('/admin/emulator/cleanup', { method: 'POST', body: '{}' }),
  resetAdminEmulator: () => api<AdminEmulatorDiagnostics>('/admin/emulator/reset', { method: 'POST', body: '{}' }),
  stopAdminEmulatorSession: (sessionID: string) => api<AdminEmulatorDiagnostics>(`/admin/emulator/sessions/${encodeURIComponent(sessionID)}`, { method: 'DELETE' }),
}
