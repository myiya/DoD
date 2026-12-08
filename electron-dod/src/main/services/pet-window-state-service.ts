import { app, screen } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { PetContentInset } from '../../shared/types/api'
import { loggerService } from './logger-service'

export interface PetWindowState {
  bounds: { x: number; y: number; width: number; height: number }
  locked: boolean
  contentInset: PetContentInset
}

const STATE_FILE_NAME = 'pet-window-state.json'

/**
 * 桌宠窗口是固定尺寸（resizable: false），尺寸不参与持久化。
 * 强制使用设计尺寸，避免历史/异常状态把“透明 + 置顶”窗口撑成
 * 全屏，从而遮挡整屏点击、并让拖拽因无处可移而失效。
 */
export const PET_WINDOW_SIZE = 380

const ZERO_INSET: PetContentInset = { left: 0, top: 0, right: 0, bottom: 0 }

const normalizeInsetValue = (value: unknown): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  // 上限为半个窗口：防止异常上报把允许范围放大到失控
  return Math.min(Math.max(0, Math.round(value)), PET_WINDOW_SIZE / 2)
}

const normalizeContentInset = (value: unknown): PetContentInset => {
  if (!value || typeof value !== 'object') return { ...ZERO_INSET }
  const inset = value as Partial<PetContentInset>
  return {
    left: normalizeInsetValue(inset.left),
    top: normalizeInsetValue(inset.top),
    right: normalizeInsetValue(inset.right),
    bottom: normalizeInsetValue(inset.bottom)
  }
}

/**
 * 当前生效的“可见内容内缩量”，由渲染层测量后上报。
 * 桌宠可见内容并不铺满窗口，四周是透明留白；允许窗口向屏幕外多伸出
 * 这么多，可见的宠物才能贴到屏幕边缘而不留空隙。
 */
let contentInset: PetContentInset = { ...ZERO_INSET }

export const setPetContentInset = (value: unknown): void => {
  contentInset = normalizeContentInset(value)
}

export const clampPetWindowBounds = (
  bounds: PetWindowState['bounds']
): PetWindowState['bounds'] => {
  const display = screen.getDisplayMatching(bounds)
  const workArea = display.workArea

  const width = PET_WINDOW_SIZE
  const height = PET_WINDOW_SIZE

  // 让“可见内容”而不是“窗口边框”贴住工作区边缘，因此按内缩量向外放宽
  const minX = workArea.x - contentInset.left
  const minY = workArea.y - contentInset.top
  const maxX = workArea.x + workArea.width - width + contentInset.right
  const maxY = workArea.y + workArea.height - height + contentInset.bottom

  return {
    x: Math.min(maxX, Math.max(minX, bounds.x)),
    y: Math.min(maxY, Math.max(minY, bounds.y)),
    width,
    height
  }
}

const getDefaultBounds = (): PetWindowState['bounds'] => {
  const display = screen.getPrimaryDisplay()
  const workArea = display.workArea

  const w = PET_WINDOW_SIZE
  const h = PET_WINDOW_SIZE
  const margin = 18

  return clampPetWindowBounds({
    x: workArea.x + workArea.width - w - margin,
    y: workArea.y + workArea.height - h - margin,
    width: w,
    height: h
  })
}

class PetWindowStateService {
  private getStatePath(): string {
    return join(app.getPath('userData'), STATE_FILE_NAME)
  }

  load(): PetWindowState {
    const fallback: PetWindowState = {
      bounds: getDefaultBounds(),
      locked: false,
      contentInset: { ...contentInset }
    }

    try {
      const path = this.getStatePath()
      if (!existsSync(path)) return fallback

      const raw = readFileSync(path, 'utf-8')
      const parsed = JSON.parse(raw) as Partial<PetWindowState> | null

      if (!parsed || typeof parsed !== 'object') return fallback

      // 先恢复内缩量，再据此裁剪位置：否则贴边时向外的位置会被拉回，重启后出现空隙
      setPetContentInset(parsed.contentInset)

      const bounds =
        parsed.bounds && typeof parsed.bounds === 'object' ? parsed.bounds : fallback.bounds

      const safeBounds = {
        x: typeof bounds.x === 'number' ? bounds.x : fallback.bounds.x,
        y: typeof bounds.y === 'number' ? bounds.y : fallback.bounds.y,
        width: typeof bounds.width === 'number' ? bounds.width : fallback.bounds.width,
        height: typeof bounds.height === 'number' ? bounds.height : fallback.bounds.height
      }

      return {
        bounds: clampPetWindowBounds(safeBounds),
        locked: typeof parsed.locked === 'boolean' ? parsed.locked : fallback.locked,
        contentInset: { ...contentInset }
      }
    } catch (error) {
      loggerService.warn('Failed to load pet window state, fallback to default', error)
      return fallback
    }
  }

  save(state: Pick<PetWindowState, 'bounds' | 'locked'>): void {
    try {
      const payload: PetWindowState = {
        bounds: state.bounds,
        locked: state.locked,
        contentInset: { ...contentInset }
      }
      writeFileSync(this.getStatePath(), `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
    } catch (error) {
      loggerService.warn('Failed to save pet window state', error)
    }
  }
}

export const petWindowStateService = new PetWindowStateService()
