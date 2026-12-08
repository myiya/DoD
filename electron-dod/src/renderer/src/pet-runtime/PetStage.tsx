import { useCallback, useEffect, useRef } from 'react'
import { useDrag } from '@use-gesture/react'
import type { InteractionEvent } from '../../../shared/types/interaction'
import type { PetContentInset } from '../../../shared/types/api'
import { createSpriteRenderer, type SpriteRenderer } from './canvas/createSpriteRenderer'
import electronPetUrl from '../assets/electron.svg'
import type { SpriteAsset } from './types'

export interface PetStageProps {
  scale: number
  onEvent: (event: InteractionEvent) => void
  /** 上报可见内容相对窗口四边的透明内缩量，用于贴边时让宠物真正贴住屏幕边缘 */
  onContentInset?: (inset: PetContentInset) => void
  asset?: SpriteAsset
}

type PointerLike = {
  clientX: number
  clientY: number
  screenX: number
  screenY: number
}

type EmitFn = (
  type: InteractionEvent['type'],
  pointer: PointerLike,
  extras?: Partial<InteractionEvent>
) => void

const DEFAULT_ASSET: SpriteAsset = {
  kind: 'image',
  url: electronPetUrl
}

const IDLE_TIMEOUT_MS = 8000
const LONG_PRESS_MS = 520
const MOVE_THRESHOLD = 4

const classifyBodyPart = (
  localX: number,
  localY: number,
  width: number,
  height: number
): InteractionEvent['bodyPart'] => {
  if (width <= 0 || height <= 0) return 'unknown'

  const yRatio = localY / height
  const xRatio = localX / width

  if (yRatio > 0.86) return 'tail'
  if (yRatio < 0.22) return 'face'
  if (yRatio < 0.4) return 'head'
  if (xRatio < 0.18 || xRatio > 0.82) return 'body'
  return 'body'
}

export function PetStage(props: PetStageProps): React.JSX.Element {
  const { scale, onEvent, onContentInset, asset } = props
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rendererRef = useRef<SpriteRenderer | null>(null)

  // onEvent 每次父组件渲染都会变，放进 ref 避免反复重建事件监听
  const onEventRef = useRef(onEvent)
  useEffect(() => {
    onEventRef.current = onEvent
  }, [onEvent])

  const onContentInsetRef = useRef(onContentInset)
  useEffect(() => {
    onContentInsetRef.current = onContentInset
  }, [onContentInset])

  const lastContentInsetRef = useRef<PetContentInset | null>(null)

  // 测量“可见内容”相对窗口四边的透明留白并上报（含画布在窗口中的位置 + 精灵在画布中的留白）
  const reportContentInset = useCallback((): void => {
    const canvas = canvasRef.current
    const renderer = rendererRef.current
    const notify = onContentInsetRef.current
    if (!canvas || !renderer || !notify) return

    const rect = canvas.getBoundingClientRect()
    const inner = renderer.getContentInsets()
    const next: PetContentInset = {
      left: Math.round(rect.left + inner.left),
      top: Math.round(rect.top + inner.top),
      right: Math.round(window.innerWidth - rect.right + inner.right),
      bottom: Math.round(window.innerHeight - rect.bottom + inner.bottom)
    }

    const prev = lastContentInsetRef.current
    if (
      prev &&
      prev.left === next.left &&
      prev.top === next.top &&
      prev.right === next.right &&
      prev.bottom === next.bottom
    ) {
      return
    }

    lastContentInsetRef.current = next
    notify(next)
  }, [])

  // 由交互 effect 创建，供 useDrag 回调复用
  const emitRef = useRef<EmitFn | null>(null)

  const stateRef = useRef({
    pointerDown: false,
    dragging: false,
    longPressTriggered: false,
    idleTimer: undefined as number | undefined,
    longPressTimer: undefined as number | undefined
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const renderer = createSpriteRenderer({ canvas, asset: asset ?? DEFAULT_ASSET })
    rendererRef.current = renderer

    return () => {
      renderer.dispose()
      rendererRef.current = null
    }
  }, [asset])

  useEffect(() => {
    rendererRef.current?.setScale(scale)
  }, [scale])

  // 画布尺寸/位置变化后重新测量并上报内缩量（跟随缩放与窗口尺寸变化）
  useEffect(() => {
    reportContentInset()
    const handleResize = (): void => reportContentInset()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [reportContentInset, scale, asset])

  useEffect(() => {
    const state = stateRef.current

    const emit: EmitFn = (type, pointer, extras) => {
      const renderer = rendererRef.current
      if (!renderer) return

      const local = renderer.screenToLocal(pointer.clientX, pointer.clientY)
      const bounds = renderer.getLocalBounds()
      const bodyPart = classifyBodyPart(local.x, local.y, bounds.width, bounds.height)

      onEventRef.current({
        type,
        timestamp: Date.now(),
        bodyPart,
        local,
        screen: { x: pointer.screenX, y: pointer.screenY },
        ...extras
      })
    }

    emitRef.current = emit

    const scheduleIdle = (): void => {
      if (state.idleTimer) window.clearTimeout(state.idleTimer)
      state.idleTimer = window.setTimeout(() => {
        emit('idle', { clientX: 0, clientY: 0, screenX: 0, screenY: 0 })
      }, IDLE_TIMEOUT_MS)
    }

    const handlePointerEnter = (event: PointerEvent): void => {
      scheduleIdle()
      emit('enter', event)
    }

    const handlePointerLeave = (event: PointerEvent): void => {
      scheduleIdle()
      emit('exit', event)
    }

    const handlePointerDown = (event: PointerEvent): void => {
      scheduleIdle()
      state.pointerDown = true
      state.longPressTriggered = false

      if (state.longPressTimer) window.clearTimeout(state.longPressTimer)
      state.longPressTimer = window.setTimeout(() => {
        if (!state.pointerDown || state.dragging) return
        state.longPressTriggered = true
        emit('pet', event)
      }, LONG_PRESS_MS)
    }

    const handlePointerMove = (): void => {
      scheduleIdle()
    }

    const handlePointerUp = (event: PointerEvent): void => {
      scheduleIdle()
      state.pointerDown = false
      if (state.longPressTimer) {
        window.clearTimeout(state.longPressTimer)
        state.longPressTimer = undefined
      }

      // 若处于拖拽中，本次不判定为 tap；dragEnd 由 useDrag 统一发出
      if (!state.dragging && !state.longPressTriggered) {
        emit('tap', event)
      }

      state.longPressTriggered = false
    }

    const handleWheel = (event: WheelEvent): void => {
      scheduleIdle()
      emit(
        'scale',
        {
          clientX: event.clientX,
          clientY: event.clientY,
          screenX: event.screenX,
          screenY: event.screenY
        },
        { scaleDelta: event.deltaY }
      )
    }

    const target = containerRef.current
    if (!target) return

    target.addEventListener('pointerenter', handlePointerEnter)
    target.addEventListener('pointerleave', handlePointerLeave)
    target.addEventListener('pointerdown', handlePointerDown)
    target.addEventListener('pointermove', handlePointerMove)
    target.addEventListener('pointerup', handlePointerUp)
    target.addEventListener('pointercancel', handlePointerUp)
    target.addEventListener('wheel', handleWheel, { passive: true })

    scheduleIdle()

    return () => {
      if (state.idleTimer) window.clearTimeout(state.idleTimer)
      if (state.longPressTimer) window.clearTimeout(state.longPressTimer)
      target.removeEventListener('pointerenter', handlePointerEnter)
      target.removeEventListener('pointerleave', handlePointerLeave)
      target.removeEventListener('pointerdown', handlePointerDown)
      target.removeEventListener('pointermove', handlePointerMove)
      target.removeEventListener('pointerup', handlePointerUp)
      target.removeEventListener('pointercancel', handlePointerUp)
      target.removeEventListener('wheel', handleWheel)
    }
  }, [])

  /**
   * 拖拽交给 @use-gesture：
   * - pointer.capture: true → 内部调用 setPointerCapture，
   *   因此即使窗口没跟上光标、光标已移出桌宠窗口，pointermove 依然会送到这里，拖拽不会中断
   * - threshold → 超过 4px 才判定为拖拽，短按仍然是 tap
   *
   * 这里只负责发出 dragStart / drag / dragEnd 与光标的全局坐标（screenX/screenY），
   * 真正的窗口移动由主进程按绝对定位完成。
   */
  const bind = useDrag(
    ({ first, last, event }) => {
      const state = stateRef.current
      const emit = emitRef.current
      if (!emit) return

      const pointer = event as unknown as PointerEvent

      if (first) {
        state.dragging = true
        if (state.longPressTimer) {
          window.clearTimeout(state.longPressTimer)
          state.longPressTimer = undefined
        }
        emit('dragStart', pointer)
        return
      }

      if (last) {
        state.dragging = false
        state.pointerDown = false
        emit('dragEnd', pointer)
        return
      }

      if (state.dragging) {
        emit('drag', pointer)
      }
    },
    {
      threshold: MOVE_THRESHOLD,
      pointer: { capture: true }
    }
  )

  return (
    <div className="pet-stage" ref={containerRef} {...bind()}>
      <canvas ref={canvasRef} />
    </div>
  )
}
