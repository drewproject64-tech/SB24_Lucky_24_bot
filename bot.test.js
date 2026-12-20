import test from 'node:test'
import assert from 'node:assert/strict'
import { profile, commands, messageScreen, screen, pace } from './bot.js'
import { questions, sports } from './sports.js'
import { telegram, setup, handle, poll } from './telegram.js'

const buttons = page => page.reply_markup.inline_keyboard.flat()
const ids = page => buttons(page).map(b => b.callback_data)
const chat = { type: 'private', id: 7 }

test('three main buttons for Start, ad links, help, and unrecognized messages', () => {
  for (const input of ['/start', '/start campaign1', '/start@SB24_Lucky_24_bot', '/help', 'Hi', undefined]) {
    const page = messageScreen(input)
    assert.deepEqual(ids(page), ['rules', 'quiz', 'pace'])
    for (const b of buttons(page)) assert.match(b.text, /[ក-អ]/)
  }
  assert.equal(messageScreen('/start abc').text, screen('start').text)
})

test('all sports have readable Khmer rules and navigation', () => {
  const list = ids(messageScreen('/rules'))
  assert.equal(list.length, sports.length + 1)
  sports.forEach((s, i) => {
    const page = screen(list[i])
    assert.ok(page.text.includes(s.name))
    assert.ok(page.text.length < 4096)
    assert.deepEqual(ids(page), ['rules', 'quiz', 'start'])
  })
})

test('all question choices show a matching explanation and correct score', () => {
  questions.forEach(([sport, prompt, choices, correct, rule], i) => {
    const key = 'q:' + i.toString(36) + '1234:0:0'
    const question = screen(key)
    assert.ok(question.text.includes(prompt))
    assert.deepEqual(buttons(question).map(b => b.text), choices)
    ids(question).forEach((action, j) => {
      assert.ok(Buffer.byteLength(action) <= 64)
      const feedback = screen(action)
      assert.ok(feedback.text.includes(sports[sport].rules[rule]))
      assert.ok(feedback.text.includes(choices[correct]))
      assert.ok(feedback.text.endsWith(j === correct ? '១ / ១' : '០ / ១'))
    })
  })
})

test('quiz draws five unique questions and carries score across buttons', () => {
  let page = messageScreen('/quiz')
  const seen = new Set()
  for (let step = 0; step < 5; step++) {
    const question = questions.find(q => page.text.includes(q[1]))
    seen.add(question)
    const answer = ids(page)[question[3]]
    const feedback = screen(answer)
    assert.deepEqual(screen(answer), feedback)
    if (step === 4) {
      assert.ok(feedback.text.endsWith('៥ / ៥'))
      assert.deepEqual(ids(feedback), ['quiz', 'start'])
    } else page = screen(ids(feedback)[0])
  }
  assert.equal(seen.size, 5)
  assert.deepEqual(screen('q:zzzzz:9:9:4'), screen('start'))
})

test('Khmer, Western, fractional distances, long runs and rounding', () => {
  assert.equal(pace('៥ ២៥:៣០'), pace('5 25:30'))
  assert.match(pace('5 25:30'), /៥ នាទី ៦ វិនាទី/)
  assert.match(messageScreen('/pace 5 25:00').text, /១២.០០/)
  assert.match(pace('10 1:05:00'), /៦ នាទី ៣០ វិនាទី/)
  assert.match(pace('2.5 12:29'), /៥ នាទី ០ វិនាទី/)
  assert.equal(pace('2,5 12:29'), pace('2.5 12:29'))
  assert.match(screen('example').text, /១១.៧៦/)
})

test('invalid pace entries cannot produce misleading calculations', () => {
  for (const value of ['0 10:00','-5 10:00','1 00:00','5 24:60','2 1:72:05','5 30','5 12:']) {
    assert.equal(pace(value), null)
    assert.deepEqual(ids(messageScreen(value)), ['pace','start'])
  }
})

test('profile uses designated name, Khmer default and km, preserves existing photo', async () => {
  assert.equal(profile.name, 'SB24 - Lucky24')
  assert.equal(profile.username, 'SB24_Lucky_24_bot')
  assert.ok(profile.about.length <= 120 && profile.description.length <= 512)
  for (const total_count of [0, 1]) {
    const calls = []
    await setup(async (method, data) => {
      calls.push([method, data])
      return { username: 'sb24_lucky_24_bot', id: 123, total_count, url: '' }
    })
    for (const lang of ['', 'km']) {
      const params = Object.fromEntries(calls.filter(([,data]) => data?.language_code === lang))
      assert.equal(params.setMyName.name, profile.name)
      assert.equal(params.setMyDescription.description, profile.description)
      assert.equal(params.setMyShortDescription.short_description, profile.about)
      assert.deepEqual(params.setMyCommands.commands, commands)
    }
    const uploads = calls.filter(([name]) => name === 'setMyProfilePhoto')
    assert.equal(uploads.length, 1 - total_count)
    if (!total_count) {
      const file = uploads[0][1].get('avatar')
      assert.equal(file.type, 'image/jpeg')
      assert.ok(file.size > 0)
    }
  }
})

test('incorrect account or active webhook stops before any changes', async () => {
  const calls = []
  await assert.rejects(setup(async m => { calls.push(m); return { username: 'other' } }), /BOT_TOKEN/)
  assert.deepEqual(calls, ['getMe'])
  await assert.rejects(setup(async m => {
    calls.push(m)
    return { username: profile.username, url: 'https://example.org' }
  }), /webhook/)
  assert.deepEqual(calls.slice(1), ['getMe','getWebhookInfo'])
})

test('callback acknowledgement, inline editing and fallback for outdated messages', async () => {
  const calls = []
  const call = async (method, data) => { calls.push([method, data]) }
  await handle(call, { message: { chat, text: '/start' } })
  const message = { chat, message_id: 10, ...calls[0][1] }
  const update = { callback_query: { id: 'test', data: 'rules', message } }
  await handle(call, update)
  assert.deepEqual(calls.map(([m]) => m), ['sendMessage','answerCallbackQuery','editMessageText'])
  assert.equal(calls[2][1].text, screen('rules').text)
  await handle(async (method, data) => {
    if (method === 'editMessageText') throw Object.assign(new Error(), { code: 400 })
    await call(method, data)
  }, update)
  assert.equal(calls.at(-1)[0], 'sendMessage')
})

test('polling advances past ignored updates and blocked users', async () => {
  const offsets = []
  const sent = []
  await poll(async (method, data) => {
    if (method === 'getUpdates') {
      offsets.push(data.offset)
      return offsets.length > 1 ? [] : [
        { update_id: 8, message: { chat: { type: 'group' } } },
        { update_id: 9, message: { chat: { ...chat, id: 8 } } },
        { update_id: 10, message: { chat, text: '/pace' } }
      ]
    }
    if (data.chat_id === 8) throw Object.assign(new Error('Simulated blocked chat'), { code: 403 })
    sent.push(data)
  }, () => offsets.length < 2)
  assert.deepEqual(offsets, [0, 11])
  assert.equal(sent.length, 1)
  assert.equal(sent[0].text, screen('pace').text)
})

test('no secrets in transport errors', async () => {
  assert.throws(() => telegram(''), /BOT_TOKEN/)
  const call = telegram('test-secret', async url => { throw new Error(url) })
  await assert.rejects(call('getMe'), { message: 'getMe network error' })
})
