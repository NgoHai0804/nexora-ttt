import type { ReactNode } from 'react';
import {
  CameraIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  ExtensionsIcon,
  EyeIcon,
  FileIcon,
  GlobeIcon,
  KeyboardIcon,
  ListIcon,
  PencilIcon,
  RestartIcon,
  Svg,
} from '@src/ui/icons';

const glyphs: Record<string, ReactNode> = {
  snapshot: <EyeIcon size={14} />,
  opened: <EyeIcon size={14} />,
  read: <FileIcon size={14} />,
  find: (
    <Svg size={14}>
      <circle cx="10" cy="10" r="6.5" />
      <path d="m15 15 6 6" />
    </Svg>
  ),
  screenshot: <CameraIcon size={14} />,
  console: (
    <Svg size={14}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m6 9 3 3-3 3m6 0h5" />
    </Svg>
  ),
  network: (
    <Svg size={14}>
      <circle cx="12" cy="5" r="2.5" />
      <circle cx="5" cy="19" r="2.5" />
      <circle cx="19" cy="19" r="2.5" />
      <path d="M12 8v4H5v4m7-4h7v4" />
    </Svg>
  ),
  resource: (
    <Svg size={14}>
      <path d="m12 2 9 5v10l-9 5-9-5V7zm0 10 9-5m-9 5L3 7m9 5v10" />
    </Svg>
  ),
  script: (
    <Svg size={14}>
      <path d="m7 7-5 5 5 5m10-10 5 5-5 5m-4-14-3 18" />
    </Svg>
  ),
  click: (
    <Svg size={14}>
      <path d="m5 3 14 10-7 1-3 7z" />
    </Svg>
  ),
  set: <PencilIcon size={14} />,
  fill_form: <ListIcon size={14} />,
  type: (
    <Svg size={14}>
      <path d="M3 7V4h14v3M10 4v16m-4 0h8m4-9h4m-2 0v9m-2 0h4" />
    </Svg>
  ),
  press: <KeyboardIcon size={14} />,
  hover: (
    <Svg size={14}>
      <path d="m7 3 13 9-6 1-3 6zM3 21h17" />
    </Svg>
  ),
  scroll: (
    <Svg size={14}>
      <path d="M12 3v18m-5-13 5-5 5 5M7 16l5 5 5-5" />
    </Svg>
  ),
  wait: (
    <Svg size={14}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6v6l4 2" />
    </Svg>
  ),
  navigate: <GlobeIcon size={14} />,
  tabs: <CopyIcon size={14} />,
  upload: (
    <Svg size={14}>
      <path d="M12 16V3m-5 5 5-5 5 5M3 16v5h18v-5" />
    </Svg>
  ),
  handle_dialog: (
    <Svg size={14}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M2 9h20m-9 7h5" />
    </Svg>
  ),
  ask_user: (
    <Svg size={14}>
      <path d="M4 3h16v14H9l-5 4z" />
      <path d="M9 8a3 3 0 0 1 6 0c0 2-3 2-3 4m0 2h.01" />
    </Svg>
  ),
  read_attachment: (
    <Svg size={14}>
      <path d="m8 13 7-7a3 3 0 0 1 4 4L9 20a5 5 0 0 1-7-7L13 2" />
    </Svg>
  ),
  save_file: <DownloadIcon size={14} />,
  skills: (
    <Svg size={14}>
      <path d="M12 6Q7 2 2 4v15q5-2 10 2 5-4 10-2V4q-5-2-10 2zm0 0v15" />
    </Svg>
  ),
  done: <CheckIcon size={14} />,
};

export function ActivityIcon({ tool, args }: { tool: string; args: unknown }) {
  if (tool === 'navigate' && (args as { action?: string } | undefined)?.action === 'reload') {
    return <RestartIcon size={14} />;
  }
  return Object.hasOwn(glyphs, tool) ? glyphs[tool] : <ExtensionsIcon size={14} />;
}
