import { Code2 } from 'lucide-react'

type ProjectRuntimeIconProps = {
  runtime?: string
}

function ReactNativeMark() {
  return <svg viewBox="-12 -10.5 24 21" aria-hidden="true" focusable="false">
    <circle cx="0" cy="0" r="2" fill="currentColor" />
    <ellipse rx="11" ry="4.2" fill="none" stroke="currentColor" strokeWidth="1.25" />
    <ellipse rx="11" ry="4.2" fill="none" stroke="currentColor" strokeWidth="1.25" transform="rotate(60)" />
    <ellipse rx="11" ry="4.2" fill="none" stroke="currentColor" strokeWidth="1.25" transform="rotate(120)" />
  </svg>
}

function FlutterMark() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M14.3 2 4 12.3l3.1 3.1L20.5 2z" fill="currentColor" />
    <path d="m10.3 18.6 3.1 3.1 7.1-7.1h-6.2z" fill="currentColor" opacity=".86" />
    <path d="m7.1 15.4 3.2 3.2 3.1-3.2-3.1-3.1z" fill="currentColor" opacity=".62" />
  </svg>
}

export function ProjectRuntimeIcon({ runtime }: ProjectRuntimeIconProps) {
  const normalizedRuntime = runtime?.trim().toLowerCase() ?? ''
  const isReactNative = normalizedRuntime === 'react native' || normalizedRuntime === 'react-native'
  const isFlutter = normalizedRuntime === 'flutter'
  const runtimeClass = isReactNative ? 'project-runtime-react' : isFlutter ? 'project-runtime-flutter' : 'project-runtime-generic'
  const label = isReactNative ? 'React Native project' : isFlutter ? 'Flutter project' : `${runtime || 'Mobile'} project`

  return <div className={`project-icon project-runtime-icon ${runtimeClass}`} role="img" aria-label={label} title={label}>
    {isReactNative ? <ReactNativeMark /> : isFlutter ? <FlutterMark /> : <Code2 size={19} aria-hidden="true" />}
  </div>
}
