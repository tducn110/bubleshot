import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import {
  ArrowLeft,
  AlertTriangle,
  Bomb,
  Heart,
  Languages,
  Medal,
  Music,
  Pause,
  Play,
  Rainbow,
  RotateCcw,
  Rows3,
  Trophy,
  UserRound,
  Vibrate,
  Volume2,
  VolumeX,
  type LucideIcon,
  Zap,
} from "lucide-react"
import { Assets, Texture } from "pixi.js"

/**
 * Standard UI icons have one source of truth: the Lucide component itself.
 * Pixi cannot mount a React SVG component, so the component is serialized to
 * an SVG data URI once and loaded as a cached texture. No icon geometry is
 * recreated with Pixi Graphics here.
 */
export type PixiIconName =
  | "arrowLeft"
  | "alertTriangle"
  | "bomb"
  | "heart"
  | "languages"
  | "medal"
  | "trophy"
  | "userRound"
  | "pause"
  | "play"
  | "rainbow"
  | "rotateCcw"
  | "rows3"
  | "music"
  | "volume"
  | "volumeX"
  | "vibration"
  | "lightning"

const ICON_SIZE = 64

const ICON_COMPONENTS: Record<PixiIconName, LucideIcon> = {
  arrowLeft: ArrowLeft,
  alertTriangle: AlertTriangle,
  bomb: Bomb,
  heart: Heart,
  languages: Languages,
  medal: Medal,
  trophy: Trophy,
  userRound: UserRound,
  pause: Pause,
  play: Play,
  rainbow: Rainbow,
  music: Music,
  volume: Volume2,
  volumeX: VolumeX,
  vibration: Vibrate,
  rotateCcw: RotateCcw,
  rows3: Rows3,
  lightning: Zap,
}

const textureCache = new Map<string, Promise<Texture>>()

function normalizeSvg(svg: string): string {
  // Lucide/SVGO minifies SVG arc commands (a/A) without whitespace between
  // the rotation angle and boolean flags (e.g. "00-2.474" or "01.471").
  // Pixi's parse-svg-path regex treats "00" as a single token, which throws
  // "malformed path data" and fails texture generation. Ensure boolean flags
  // are cleanly space-separated.
  return svg.replace(/d="([^"]+)"/g, (_, path: string) => {
    const normalized = path.replace(
      /([aA](?:\s*-?\d*\.?\d+(?:e[-+]?\d+)?){3}\s*)([01])\s*([01])(?=[\s\d.-])/gi,
      "$1 $2 $3 ",
    )
    return `d="${normalized}"`
  })
}

function makeSvgDataUri(name: PixiIconName): string {
  const rawSvg = renderToStaticMarkup(
    createElement(ICON_COMPONENTS[name], {
      color: "#ffffff",
      height: ICON_SIZE,
      size: ICON_SIZE,
      strokeWidth: 2,
      width: ICON_SIZE,
    }),
  )
  const svg = normalizeSvg(rawSvg)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** Load one official Lucide SVG as a shared Pixi texture. */
export function loadLucideIconTexture(name: PixiIconName): Promise<Texture> {
  const existing = textureCache.get(name)
  if (existing) return existing

  const texture = Assets.load<Texture>({
    src: makeSvgDataUri(name),
    parser: "svg",
    data: { resolution: 2 },
  })
  textureCache.set(name, texture)
  return texture
}

/** Load the complete icon set before the scene is made visible. */
export async function loadLucideIconTextures(): Promise<Readonly<Record<PixiIconName, Texture>>> {
  const names = Object.keys(ICON_COMPONENTS) as PixiIconName[]
  const textures = await Promise.all(
    names.map(
      async (name) => [name, await loadLucideIconTexture(name)] as const,
    ),
  )
  return Object.fromEntries(textures) as Readonly<Record<PixiIconName, Texture>>
}
