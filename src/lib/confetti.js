// Two bursts for scores of 90 and up. Loaded on demand to keep it out of the main bundle.
export async function fireCookedConfetti() {
  const { default: confetti } = await import('canvas-confetti')
  confetti({
    particleCount: 100,
    spread: 70,
    origin: { y: 0.3 },
    colors: ['#ef4444', '#f97316', '#eab308', '#ff6b6b', '#ff8c00'],
  })
  setTimeout(() => {
    confetti({
      particleCount: 50,
      spread: 100,
      origin: { y: 0.4 },
      colors: ['#ef4444', '#f97316', '#eab308'],
    })
  }, 200)
}
