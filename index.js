import { telegram, setup, poll } from './telegram.js'

let running = true
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => { running = false })
}
try {
  const call = telegram(process.env.BOT_TOKEN?.trim())
  await setup(call)
  console.log('SB24 - Lucky24 is ready for private messages.')
  await poll(call, () => running)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
