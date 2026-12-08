import { ipcMain } from 'electron'
import { createPetWindow } from '../bootstrap/create-pet-window'
import {
  clampPetWindowBounds,
  petWindowStateService,
  setPetContentInset
} from '../services/pet-window-state-service'
import { loggerService } from '../services/logger-service'
import { windowState } from '../state/windows'

const getOrCreatePetWindow = (): ReturnType<typeof createPetWindow> => {
  const existing = windowState.getPetWindow()
  if (existing && !existing.isDestroyed()) return existing
  return createPetWindow()
}

const safeHandle = <TResult>(
  channel: string,
  handler: (...args: unknown[]) => TResult | Promise<TResult>
): void => {
  ipcMain.removeHandler(channel)
  ipcMain.handle(channel, async (_, ...args) => {
    try {
      return await handler(...args)
    } catch (error) {
      loggerService.error(`IPC handler failed: ${channel}`, error)
      throw error
    }
  })
}

/**
 * 拖拽会话：记录“抓取点”相对窗口左上角的偏移。
 * 拖动时用「光标全局坐标 - 偏移」直接算出目标位置（绝对定位），
 * 不依赖上一帧状态，因此丢帧/事件合并都不会累积漂移。
 */
let dragOffset: { x: number; y: number } | null = null

export const registerPetWindowIpc = (): void => {
  safeHandle('petWindow:show', () => {
    const win = getOrCreatePetWindow()
    win.showInactive()
  })

  safeHandle('petWindow:hide', () => {
    const win = getOrCreatePetWindow()
    win.hide()
  })

  safeHandle('petWindow:isVisible', () => {
    const win = getOrCreatePetWindow()
    return win.isVisible()
  })

  safeHandle('petWindow:beginDrag', (screenX, screenY) => {
    const win = getOrCreatePetWindow()
    const bounds = win.getBounds()
    const sx = typeof screenX === 'number' ? screenX : bounds.x
    const sy = typeof screenY === 'number' ? screenY : bounds.y
    dragOffset = { x: sx - bounds.x, y: sy - bounds.y }
  })

  safeHandle('petWindow:dragTo', (screenX, screenY) => {
    if (!dragOffset) return
    const win = getOrCreatePetWindow()
    const sx = typeof screenX === 'number' ? screenX : 0
    const sy = typeof screenY === 'number' ? screenY : 0
    const bounds = win.getBounds()
    const nextBounds = clampPetWindowBounds({
      ...bounds,
      x: Math.round(sx - dragOffset.x),
      y: Math.round(sy - dragOffset.y)
    })

    // 拖动过程中不做状态落盘：save 是同步写文件，每帧写一次会明显卡顿
    win.setBounds(nextBounds, false)
  })

  safeHandle('petWindow:endDrag', () => {
    if (!dragOffset) return
    dragOffset = null

    const win = getOrCreatePetWindow()
    // 松手时统一持久化一次位置
    petWindowStateService.save({
      bounds: win.getBounds(),
      locked: windowState.getPetLocked()
    })
  })

  safeHandle('petWindow:setContentInset', (inset) => {
    setPetContentInset(inset)

    // 内缩量变化会影响允许的贴边范围，重新裁剪一次当前位置
    const win = getOrCreatePetWindow()
    const nextBounds = clampPetWindowBounds(win.getBounds())
    win.setBounds(nextBounds, false)
    petWindowStateService.save({ bounds: nextBounds, locked: windowState.getPetLocked() })
  })

  safeHandle('petWindow:setLocked', (locked) => {
    const win = getOrCreatePetWindow()
    const nextLocked = Boolean(locked)
    win.setIgnoreMouseEvents(nextLocked, { forward: true })
    windowState.setPetLocked(nextLocked)
    petWindowStateService.save({
      bounds: win.getBounds(),
      locked: nextLocked
    })
  })

  safeHandle('petWindow:getLocked', () => {
    getOrCreatePetWindow()
    return windowState.getPetLocked()
  })
}
