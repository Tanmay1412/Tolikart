import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pollWhileVisible } from './pollWhileVisible.js'

let stop

// The tests run without a browser, so this stands in for the page.
beforeEach(() => {
  vi.useFakeTimers()
  const page = new EventTarget()
  page.hidden = false
  vi.stubGlobal('document', page)
})

afterEach(() => {
  stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function setHidden(hidden) {
  document.hidden = hidden
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('pollWhileVisible', () => {
  it('runs the task every 10 seconds', async () => {
    const task = vi.fn().mockResolvedValue()
    stop = pollWhileVisible(task, 10000)

    await vi.advanceTimersByTimeAsync(9999)
    expect(task).toHaveBeenCalledTimes(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(task).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(20000)
    expect(task).toHaveBeenCalledTimes(3)
  })

  it('pauses while the tab is hidden and runs as soon as it is shown again', async () => {
    const task = vi.fn().mockResolvedValue()
    stop = pollWhileVisible(task, 10000)

    setHidden(true)
    await vi.advanceTimersByTimeAsync(60000)
    expect(task).toHaveBeenCalledTimes(0)

    setHidden(false)
    expect(task).toHaveBeenCalledTimes(1)
  })

  it('waits for a slow request instead of starting another one', async () => {
    let finish
    const task = vi.fn(() => new Promise((resolve) => (finish = resolve)))
    stop = pollWhileVisible(task, 10000)

    await vi.advanceTimersByTimeAsync(30000)
    expect(task).toHaveBeenCalledTimes(1)

    finish()
    await vi.advanceTimersByTimeAsync(10000)
    expect(task).toHaveBeenCalledTimes(2)
  })

  it('keeps going after a failed request', async () => {
    const task = vi.fn().mockRejectedValue(new Error('offline'))
    stop = pollWhileVisible(task, 10000)

    await vi.advanceTimersByTimeAsync(20000)
    expect(task).toHaveBeenCalledTimes(2)
  })

  it('does nothing more after it is stopped', async () => {
    const task = vi.fn().mockResolvedValue()
    stop = pollWhileVisible(task, 10000)
    stop()

    setHidden(false)
    await vi.advanceTimersByTimeAsync(30000)
    expect(task).toHaveBeenCalledTimes(0)
  })
})
