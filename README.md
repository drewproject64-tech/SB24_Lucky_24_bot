# SB24 - Lucky24

A Khmer sports learning bot for [@SB24_Lucky_24_bot](https://t.me/SB24_Lucky_24_bot). It works in private chats over Telegram long polling. Node.js 22 or later is required. There are no third-party runtime packages, sports feeds, or database credentials.

## Three main buttons

| Button | Command | What it does |
| --- | --- | --- |
| ច្បាប់កីឡា | `/rules` | Browse Khmer rules for football, basketball and indoor volleyball. |
| សំណួរកីឡា | `/quiz` | Answer five different questions drawn from a bank of twelve. Every answer has an explanation and a running score. |
| គណនាល្បឿនរត់ | `/pace` | Calculate time per kilometre and average speed from distance and elapsed time. |

Use `/start` to return to the menu at any time. Use `/help` for instructions. For pace, send kilometres followed by minutes and seconds or hours, minutes and seconds. Both `៥ ២៥:៣០` and `5 25:30` should give 5 minutes 6 seconds per kilometre and 11.76 km/h. Fractional kilometres are supported.

## Deploy as one background worker

1. In [BotFather](https://t.me/BotFather), select the bot with username `SB24_Lucky_24_bot` or register it if available. Keep the token private. The script checks the username before making changes.
2. In Render, connect this repository's `main` branch to a **Background Worker** with the Node runtime. Review hosting costs before deploying. An alternative is any always-on Node.js host with outbound HTTPS access.
3. Set the build command to `npm ci && npm test` and start command to `npm start`. Add `BOT_TOKEN` as a secret environment variable in the host dashboard. Never commit the token.
4. Run one instance. If a webhook is already active, first confirm it is safe to retire that integration. The worker will leave it untouched and stop. A polling conflict usually means another process is running with the same token.
5. Wait for the ready message in the logs. Check the profile photo, name, About, description and commands in Telegram.

For local tests, run `npm ci` then `npm test`. No token is needed. For a local live run with the hosted worker stopped, set `BOT_TOKEN` in the environment and run `npm start`. Alternatively, use an untracked local `.env` file with `node --env-file=.env index.js`.

## Profile and data

Edit `profile` and `commands` in [bot.js](bot.js). On startup, [telegram.js](telegram.js) applies the exact display name, Khmer About, description, and command descriptions to the default and Khmer language settings. Other previously configured translations may still appear for those languages. The username is managed in BotFather.

The worker uploads [profile.jpg](profile.jpg) only when Telegram reports no profile pictures. If this step fails, set the included picture manually in BotFather. The app stores no user database, does not log chat content, and carries quiz progress in Telegram inline buttons.

## Before submitting an ad

- Test the bot from a separate account on mobile and desktop. Open all three sports, finish a quiz, run a pace calculation, and try `/help` and `/start`.
- Verify the profile and any existing branding accurately represent this sports service. Keep it available during review and throughout the campaign.
- Use Khmer for the ad and target Khmer-language channels. Review the [Telegram Ads guidelines](https://ads.telegram.org/guidelines). Telegram decides approval. Gambling promotion, odds, betting forecasts, hidden redirects, and content swaps to evade moderation are prohibited.

Suggested Khmer ad copy

> ស្វែងយល់ពីច្បាប់បាល់ទាត់ បាល់បោះ និងបាល់ទះ ឆ្លើយសំណួរកីឡា និងគណនាល្បឿនរត់ជាភាសាខ្មែរ។

Destination URL [https://t.me/SB24_Lucky_24_bot](https://t.me/SB24_Lucky_24_bot)

## Sports references

The short explanations in [sports.js](sports.js) summarize standard formats. Competition-specific rules may vary.

- [IFAB Laws of the Game](https://www.theifab.com/laws/latest/)
- [FIBA basketball rules](https://about.fiba.basketball/en/our-sport/basketball)
- [FIVB volleyball rules](https://www.fivb.com/volleyball/the-game/basic-rules/)
