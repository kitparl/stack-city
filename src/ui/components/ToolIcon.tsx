import type { Upgrade } from '../../core/tr01/contract'

/** Same silhouettes as the district: twin towers, stacked tiles, drum. */
export function ToolIcon({ tool }: { tool: Upgrade }) {
  return (
    <svg className="glyph" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {tool === 'api' && (
        <g fill="currentColor">
          <path d="M5 8h9v20H5zM18 4h9v24h-9z" opacity=".45" />
          <path d="M7 12h5v2H7zm0 5h5v2H7zm0 5h5v2H7zM20 8h5v2h-5zm0 5h5v2h-5zm0 5h5v2h-5z" />
        </g>
      )}
      {tool === 'cache' && (
        <g fill="currentColor">
          <path d="M16 3l12 6-12 6L4 9z" />
          <path d="M4 15l12 6 12-6v3l-12 6-12-6zM4 22l12 6 12-6v2l-12 7-12-7z" opacity=".65" />
        </g>
      )}
      {tool === 'database' && (
        <g fill="currentColor">
          <ellipse cx="16" cy="7" rx="11" ry="4" />
          <path d="M5 10c4 4 18 4 22 0v4c-4 4-18 4-22 0zm0 7c4 4 18 4 22 0v4c-4 4-18 4-22 0zm0 7c4 4 18 4 22 0v1c-2 6-20 6-22 0z" />
        </g>
      )}
    </svg>
  )
}
