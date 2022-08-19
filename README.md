# Galactichante-Bot
![GitHub last commit](https://img.shields.io/github/last-commit/Galactica-MC/Galactichante-Bot) ![GitHub](https://img.shields.io/github/license/Galactica-MC/Galactichante-Bot) ![Snyk Vulnerabilities for GitHub Repo](https://img.shields.io/snyk/vulnerabilities/github/Galactica-MC/Galactichante-Bot)

Official music bot of the Galactica's Discord.

## 🚀 Getting Started

These instructions will get you a copy of the project up and running on your local machine for development.

### Prerequisites

1. NodeJS 18.7.x
2. NPM
3. FFMPEG
4. Bot's token (see: https://discord.com/developers)
5. SoundCloud Account (optionnal)
6. Genius Account (optionnal)

### Installation
Clone github repo
```sh 
  $ git clone https://github.com/Galactica-MC/Galactichante-Bot
```
Install dependencies
```sh
  $ npm install
```
Start the bot!
```sh
  $ npm run start
```

## ⚙️ Configuration

Copy or Rename `config.json.example` to `config.json` and fill out the values:

```json
{
  "token": "",

  "intents": ["Guilds", "GuildMembers", "GuildBans", "GuildEmojisAndStickers", "GuildVoiceStates", "GuildMessages", "GuildIntegrations", "GuildMessageReactions", "DirectMessages"],
  "partials": ["CHANNEL", "MESSAGE", "REACTION"],

  "clientId": "",
  "guildId": "",

  "disabledModules": [],
  "disabledCommands": [],

  "custom_activity": null,

  "optional_soundcloud_client_id": "",
  "optional_genius_token": "",
  "max_playlist_size": 10,
  "stay_time": 30,
  "default_volume": 100,
  "sendPlayingMessage": true,

  "playlists": [],

  "roleOnVoiceChannels": {},

  "commandsAllowedChannels": [],

  "roles": {
    "equipe": "",
  }
}
```

## 🤝 Contributing

Just contribute :)

## Authors

* **[Sourack](https://github.com/Sourack)** - *Initial work*

See also the list of [contributors](https://github.com/Galactica-MC/Galactichante-Bot/contributors) who participated in this project.
