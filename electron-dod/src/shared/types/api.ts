import type { AppConfig } from './config'
import type { QuotePackListResult } from './quote-pack'
import type { ActiveQuotePackContent } from './quote'

export interface AppApi {
  getVersion: () => Promise<string>
}

/** 桌宠可见内容相对窗口四边的透明内缩量（像素） */
export interface PetContentInset {
  left: number
  top: number
  right: number
  bottom: number
}

export interface ConfigApi {
  get: () => Promise<AppConfig>
  update: (patch: Partial<AppConfig>) => Promise<AppConfig>
  reset: () => Promise<AppConfig>
  onChanged: (listener: (config: AppConfig) => void) => () => void
}

export interface PetWindowApi {
  show: () => Promise<void>
  hide: () => Promise<void>
  isVisible: () => Promise<boolean>
  /** 开始拖拽：传入按下时的光标全局坐标（screenX/screenY），主进程记录抓取偏移 */
  beginDrag: (screenX: number, screenY: number) => Promise<void>
  /** 拖拽中：传入当前光标全局坐标，主进程按绝对定位移动窗口 */
  dragTo: (screenX: number, screenY: number) => Promise<void>
  /** 结束拖拽：持久化窗口位置 */
  endDrag: () => Promise<void>
  /** 上报可见内容相对窗口四边的透明内缩量，主进程据此允许窗口贴边时向外伸出 */
  setContentInset: (inset: PetContentInset) => Promise<void>
  setLocked: (locked: boolean) => Promise<void>
  getLocked: () => Promise<boolean>
}

export interface QuotePackApi {
  list: () => Promise<QuotePackListResult>
  reload: () => Promise<QuotePackListResult>
  importFromPath: (filePath: string) => Promise<QuotePackListResult>
  setActive: (packId: string | null) => Promise<QuotePackListResult>
  delete: (packId: string) => Promise<QuotePackListResult>
  getActiveQuotes: () => Promise<ActiveQuotePackContent>
}

export interface LogApi {
  clear: () => Promise<void>
  openDirectory: () => Promise<void>
}

export interface DesktopPetApi {
  app: AppApi
  config: ConfigApi
  petWindow: PetWindowApi
  quotePack: QuotePackApi
  log: LogApi
}
