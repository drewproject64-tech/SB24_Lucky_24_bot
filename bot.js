import { sports, questions } from './sports.js'

export const profile = {
  name: 'SB24 - Lucky24',
  username: 'SB24_Lucky_24_bot',
  about: 'រៀនច្បាប់កីឡា សាកល្បងចំណេះដឹង និងគណនាល្បឿនរត់ជាភាសាខ្មែរ។',
  description: 'សូមស្វាគមន៍មកកាន់ SB24 - Lucky24!\n\nស្វែងយល់ពីច្បាប់បាល់ទាត់ បាល់បោះ និងបាល់ទះ។ ឆ្លើយសំណួរ ៥ ក្នុងមួយជុំ ដើម្បីមើលពិន្ទុ និងការពន្យល់។ អ្នកក៏អាចបញ្ចូលចម្ងាយ និងរយៈពេលរត់ ដើម្បីគណនាពេលវេលាជាមធ្យមក្នុងមួយគីឡូម៉ែត្រ។\n\nចុច /start ដើម្បីចាប់ផ្ដើម។'
}

export const commands = [
  { command: 'start', description: 'បើកម៉ឺនុយមេ' },
  { command: 'rules', description: 'ច្បាប់កីឡា' },
  { command: 'quiz', description: 'សំណួរកីឡា' },
  { command: 'pace', description: 'គណនាល្បឿនរត់' },
  { command: 'help', description: 'របៀបប្រើប្រាស់' }
]

const button = (text, callback_data) => ({ text, callback_data })
const page = (text, ...buttons) => ({
  text, reply_markup: { inline_keyboard: buttons.map(b => [b]) }
})
const home = button('ម៉ឺនុយមេ', 'start')
const menu = commands.slice(1, 4).map(c => button(c.description, c.command))
const welcome = 'សូមស្វាគមន៍មកកាន់ ' + profile.name + '!\n\nរៀនច្បាប់កីឡា ឆ្លើយសំណួរ ៥ ក្នុងមួយជុំ ឬគណនាល្បឿនរត់របស់អ្នក។\n\nសូមជ្រើសរើសមុខងារមួយខាងក្រោម។'
const paceHelp = 'ផ្ញើចម្ងាយគិតជាគីឡូម៉ែត្រ និងរយៈពេលរត់ ដោយដកឃ្លារវាងលេខទាំងពីរ។\n\n៥ ២៥:៣០ មានន័យថា រត់ ៥ គីឡូម៉ែត្រក្នុងរយៈពេល ២៥ នាទី ៣០ វិនាទី។\n\nបើរត់លើសមួយម៉ោង អាចសរសេរបែបនេះបាន 10 1:05:00'
const khmer = n => String(n).replace(/\d/g, d => '០១២៣៤៥៦៧៨៩'[d])
const normalize = s => s.replace(/[០-៩]/g, d => '០១២៣៤៥៦៧៨៩'.indexOf(d)).replace(/\u200b/g, '').trim()

export function pace(input) {
  const match = /^(\d{1,3}(?:[.,]\d{1,3})?)\s+(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(normalize(input))
  if (!match) return null
  const [, distance, hours, minutes, seconds] = match
  const km = Number(distance.replace(',', '.'))
  const total = Number(hours || 0) * 3600 + Number(minutes) * 60 + Number(seconds)
  if (!km || !total || (hours && +minutes > 59)) return null
  const perKm = Math.round(total / km)
  if (!perKm) return null
  const speed = (km * 3600 / total).toFixed(2)
  return khmer('ចម្ងាយរត់ ' + km + ' គីឡូម៉ែត្រ\n\nពេលវេលាជាមធ្យមក្នុងមួយគីឡូម៉ែត្រ\n' +
    Math.floor(perKm / 60) + ' នាទី ' + perKm % 60 + ' វិនាទី\n\nល្បឿនមធ្យម ' + speed +
    ' គីឡូម៉ែត្រក្នុងមួយម៉ោង\n\nផ្ញើចម្ងាយ និងរយៈពេលថ្មី ដើម្បីគណនាម្ដងទៀត។')
}

// Each message carries its own five question IDs, position and score.
// No user database is needed and the buttons still work after a restart.
const roundSize = 5
function draw() {
  const pool = questions.map((_, index) => index.toString(36))
  let ids = ''
  while (ids.length < roundSize) {
    ids += pool.splice(Math.floor(Math.random() * pool.length), 1)[0]
  }
  return ids
}

function quiz(ids, step, score, answer) {
  const item = questions[parseInt(ids[step], 36)]
  if (!item || score > step) return page(welcome, ...menu)
  const [sport, prompt, choices, correct, rule] = item
  if (answer === undefined) {
    const prefix = 'q:' + ids + ':' + step + ':' + score + ':'
    return page(sports[sport].name + '  ·  សំណួរទី ' + khmer(step + 1) + ' ក្នុងចំណោម ៥\n\n' + prompt,
      ...choices.map((choice, i) => button(choice, prefix + i)))
  }
  const right = Number(answer) === correct
  const points = score + Number(right)
  const end = step === roundSize - 1
  const feedback = (right ? 'ត្រឹមត្រូវ! ' : 'ចម្លើយត្រឹមត្រូវគឺ ') + choices[correct] +
    '\n\n' + sports[sport].rules[rule] + '\n\n' + (end ? 'ពិន្ទុសរុប ' : 'ពិន្ទុបច្ចុប្បន្ន ') +
    khmer(points) + ' / ' + khmer(step + 1)
  return page(feedback, end ? button('លេងម្ដងទៀត', 'quiz') :
    button('សំណួរបន្ទាប់', 'q:' + ids + ':' + (step + 1) + ':' + points), home)
}

export function screen(action) {
  if (action === 'rules') {
    return page('ជ្រើសរើសកីឡាដើម្បីអានច្បាប់មូលដ្ឋាន។',
      ...sports.map((s, i) => button(s.name, 'sport:' + i)), home)
  }
  if (/^sport:[0-2]$/.test(action)) {
    const sport = sports[Number(action.at(-1))]
    return page(sport.name + '\n\n' + sport.rules.join('\n\n'),
      button('ជ្រើសរើសកីឡាផ្សេងទៀត', 'rules'), menu[1], home)
  }
  if (action === 'quiz') return quiz(draw(), 0, 0)
  const result = /^q:([0-9ab]{5}):([0-4]):([0-4])(?::([0-2]))?$/.exec(action)
  if (result) return quiz(result[1], +result[2], +result[3], result[4])
  if (action === 'pace') return page(paceHelp, button('មើលលទ្ធផលគំរូ', 'example'), home)
  if (action === 'example') return page('ឧទាហរណ៍ ៥ ២៥:៣០\n\n' + pace('5 25:30'), menu[2], home)
  if (action === 'help') return page(commands.map(c => '/' + c.command + '  ' + c.description).join('\n') +
    '\n\n' + paceHelp, ...menu)
  return page(welcome, ...menu)
}

export function messageScreen(input = '') {
  let text = normalize(input)
  const command = /^\/(\w+)(?:@(\w+))?(?:\s+([\s\S]+))?$/.exec(text)
  if (command && (!command[2] || command[2].toLowerCase() === profile.username.toLowerCase())) {
    const name = command[1].toLowerCase()
    if (name === 'pace' && command[3]) text = command[3]
    else if (commands.some(c => c.command === name)) return screen(name)
  }
  const selected = menu.find(b => b.text === text)
  if (selected) return screen(selected.callback_data)
  if (/^[\d.,:+-]/.test(text)) {
    const output = pace(text)
    return output ? page(output, menu[2], home) :
      page('សូមពិនិត្យចម្ងាយ និងរយៈពេលម្ដងទៀត។\n\n' + paceHelp, menu[2], home)
  }
  return page('សូមជ្រើសរើសមុខងារខាងក្រោម ឬចុច /help ដើម្បីមើលរបៀបប្រើប្រាស់។', ...menu)
}
