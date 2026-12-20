import { readFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { commands, profile, messageScreen, screen } from './bot.js'

export function telegram(token, request = fetch) {
  if (!token) throw new Error('Set BOT_TOKEN in the worker environment.')
  return async function call(method, params = {}) {
    const multipart = params instanceof FormData
    for (let attempt = 0; ; attempt++) {
      let result
      try {
        const response = await request('https://api.telegram.org/bot' + token + '/' + method, {
          method: 'POST',
          headers: multipart ? {} : { 'Content-Type': 'application/json' },
          body: multipart ? params : JSON.stringify(params),
          signal: AbortSignal.timeout(method === 'getUpdates' ? 40000 : 12000)
        })
        result = await response.json()
      } catch {
        // Never log a request URL, which contains the bot token.
        throw new Error(method + ' network error')
      }
      if (result.ok) return result.result
      const code = result.error_code
      if (code === 429 && attempt < 2) {
        await sleep(1000 * (result.parameters?.retry_after || 2))
        continue
      }
      if (method === 'editMessageText' && result.description?.includes('message is not modified')) return
      throw Object.assign(new Error(method + ' failed (' + code + ')'), { code })
    }
  }
}

export async function setup(call) {
  const me = await call('getMe')
  if (me.username?.toLowerCase() !== profile.username.toLowerCase()) {
    throw new Error('BOT_TOKEN must belong to @' + profile.username)
  }
  if ((await call('getWebhookInfo')).url) {
    throw new Error('An existing webhook is active. Disconnect it before using polling.')
  }
  for (const language_code of ['', 'km']) {
    await call('setMyName', { language_code, name: profile.name })
    await call('setMyShortDescription', { language_code, short_description: profile.about })
    await call('setMyDescription', { language_code, description: profile.description })
    await call('setMyCommands', { language_code, commands })
  }
  try {
    const photos = await call('getUserProfilePhotos', { user_id: me.id, limit: 1 })
    if (photos.total_count === 0) {
      const jpg = await readFile(new URL('./profile.jpg', import.meta.url))
      const form = new FormData()
      form.set('photo', JSON.stringify({ type: 'static', photo: 'attach://avatar' }))
      form.set('avatar', new Blob([jpg], { type: 'image/jpeg' }), 'profile.jpg')
      await call('setMyProfilePhoto', form)
    }
  } catch (error) {
    console.warn('Check the profile picture in BotFather before advertising.', error.message)
  }
}

export async function handle(call, update) {
  const query = update.callback_query
  const message = query ? query.message : update.message
  if (query) {
    // Even an expired callback should leave a working menu.
    await call('answerCallbackQuery', { callback_query_id: query.id }).catch(() => {})
  }
  if (message?.chat?.type !== 'private' || message.from?.is_bot && !query) return
  const chat_id = message.chat.id
  if (query) {
    const valid = message.reply_markup?.inline_keyboard?.flat().some(b => b.callback_data === query.data)
    const view = screen(valid ? query.data : 'start')
    try {
      await call('editMessageText', { chat_id, message_id: message.message_id, ...view })
    } catch (error) {
      if (error.code !== 400) throw error
      await call('sendMessage', { chat_id, ...view })
    }
  } else {
    await call('sendMessage', { chat_id, ...messageScreen(message.text) })
  }
}

export async function poll(call, running) {
  let offset = 0
  let delay = 1000
  while (running()) {
    try {
      const updates = await call('getUpdates', {
        offset, timeout: 25, allowed_updates: ['message', 'callback_query']
      })
      for (const update of updates) {
        if (!running()) return
        try {
          await handle(call, update)
        } catch (error) {
          // A blocked or deleted chat must not stall the queue.
          if (![400, 403].includes(error.code)) throw error
          console.warn(error.message)
        }
        offset = update.update_id + 1
      }
      delay = 1000
    } catch (error) {
      if (error.code === 401) throw error
      if (error.code === 409) throw new Error('Polling conflict. Run one worker and check webhook settings.')
      console.warn(error.message)
      await sleep(delay)
      delay = Math.min(30000, delay * 2)
    }
  }
}
