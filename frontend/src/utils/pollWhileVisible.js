// Runs task again and again, `interval` milliseconds apart, while the tab is visible.
// A hidden tab is skipped, so forgotten tabs don't keep the free server busy.
// Coming back to the tab runs the task straight away.
//
// Returns a function that stops it.
export function pollWhileVisible(task, interval) {
  let isRunning = false

  async function run() {
    // Never start a second request while a slow one is still on its way.
    if (document.hidden || isRunning) return

    isRunning = true
    try {
      await task()
    } catch {
      // One failed refresh doesn't matter: the next one tries again.
    } finally {
      isRunning = false
    }
  }

  const timerId = setInterval(run, interval)
  document.addEventListener('visibilitychange', run)

  return () => {
    clearInterval(timerId)
    document.removeEventListener('visibilitychange', run)
  }
}
