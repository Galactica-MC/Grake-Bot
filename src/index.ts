//
// Main file
//

import Discord, { ActivityType, Collection, ColorResolvable, EmbedBuilder, GuildMember, IntentsBitField, Partials, Snowflake, User } from 'discord.js';
import fs from "fs";
import { createRequire } from 'node:module';

// Create config
if (!fs.existsSync("./config.json")) {
    console.log("Creating config.json file from config.json.example...");

    fs.copyFile("./config.json.example", "./config.json", (error) => { console.error(error); });
}

// Load config
const require = createRequire(import.meta.url);
export const config = require('../config.json');
export default config;

// Create client
const client = new Discord.Client({
    intents: [IntentsBitField.Flags.Guilds, IntentsBitField.Flags.GuildMembers, IntentsBitField.Flags.GuildBans, IntentsBitField.Flags.GuildEmojisAndStickers, IntentsBitField.Flags.GuildVoiceStates, IntentsBitField.Flags.GuildMessages, IntentsBitField.Flags.GuildIntegrations, IntentsBitField.Flags.GuildMessageReactions, IntentsBitField.Flags.DirectMessages, IntentsBitField.Flags.GuildPresences],
    partials: [Partials.Channel, Partials.Message, Partials.Reaction],
    presence: {
        activities: [{
            name: config.activity,
            type: ActivityType.Playing
        }]
    }
});

// Load modules
export const modules: Collection<string, any> = new Collection();
const moduleFiles = fs.readdirSync("dist/modules").filter((file: any) => file.endsWith('.js'));
let numberOfLoadedModules = 0;
for (const file of moduleFiles) {
    const imported = import("./modules/" + file);

    imported.then(module => {
        const isDisabled = config.disabledModules.includes(module.name);

        numberOfLoadedModules++

        // Log that the module is loading
        console.log((isDisabled ? "Ignoring disabled " : "Loading ") + "module: " + module.name + " (" + numberOfLoadedModules + "/" + moduleFiles.length + ")")

        // Don't load disabled modules
        if (isDisabled) return;

        modules.set(module.name, module);

        // Load it
        module.load(client);
    })
}

// Create bot action history arrays
export const deletedMessages: Array<Snowflake> = [];

// When ready
client.on('ready', () => {
    console.log(`Logged in as ${client.user?.tag}!`);
})

// Functions
export function isStaff(member: GuildMember) {
    return member.roles.cache.some(r => [config.roles.equipe].includes(r.name));
}

export type EmbedTypes = "custom" | "error" | "success" | "failure" | "pending" | "info";

export function newEmbed(type: EmbedTypes, author?: Discord.User | { name: string; iconURL?: string; url?: string }, title?: string, description?: string, thumbnail?: string, color?: ColorResolvable): EmbedBuilder {
    switch (type) {
        case "custom": {
            let embed = new EmbedBuilder()
                .setFooter({ text: client.user!.username, iconURL: client.user!.displayAvatarURL() })
                .setTimestamp();
            if (color) embed.setColor(color);
            if (author) {
                if (author instanceof User) embed.setAuthor({ name: `${author.username}`, iconURL: author.displayAvatarURL() })
                else embed.setAuthor({ name: author.name, iconURL: author.iconURL, url: author.url });
            }
            if (title) {
                if (Array.isArray(title)) embed.setTitle(title[0]).setURL(title[1]);
                else embed.setTitle(title);
            }
            if (description) embed.setDescription(description);
            if (thumbnail) embed.setThumbnail(thumbnail);

            return embed;
        }
        case "error": {
            let embed = new EmbedBuilder()
                .setColor('#FF0000')
                .setFooter({ text: client.user!.username, iconURL: client.user!.displayAvatarURL() })
                .setTimestamp();
                embed
            if (author) {
                if (author instanceof User) embed.setAuthor({ name: `${author.username}`, iconURL: author.displayAvatarURL() })
                else embed.setAuthor({ name: author.name, iconURL: author.iconURL, url: author.url });
            }
            if (title) {
                if (Array.isArray(title)) embed.setTitle('**Erreur:** ' + title[0]).setURL(title[1]);
                else embed.setTitle('**Erreur:** ' + title);
            }
            if (description) embed.setDescription(description);
            if (thumbnail) embed.setThumbnail(thumbnail);

            return embed;
        }
        case "success": {
            let embed = new EmbedBuilder()
                .setColor('#00ff00')
                .setFooter({ text: client.user!.username, iconURL: client.user!.displayAvatarURL() })
                .setTimestamp();
            if (author) {
                if (author instanceof User) embed.setAuthor({ name: `${author.username}`, iconURL: author.displayAvatarURL() })
                else embed.setAuthor({ name: author.name, iconURL: author.iconURL, url: author.url });
            }
            if (title) {
                if (Array.isArray(title)) embed.setTitle('**Succès:** ' + title[0]).setURL(title[1]);
                else embed.setTitle('**Succès:** ' + title);
            }
            if (description) embed.setDescription(description);
            if (thumbnail) embed.setThumbnail(thumbnail);

            return embed;
        }
        case "failure": {
            let embed = new EmbedBuilder()
                .setColor('#FF0000')
                .setFooter({ text: client.user!.username, iconURL: client.user!.displayAvatarURL() })
                .setTimestamp();
            if (author) {
                if (author instanceof User) embed.setAuthor({ name: `${author.username}`, iconURL: author.displayAvatarURL() })
                else embed.setAuthor({ name: author.name, iconURL: author.iconURL, url: author.url });
            }
            if (title) {
                if (Array.isArray(title)) embed.setTitle('**Échec:** ' + title[0]).setURL(title[1]);
                else embed.setTitle('**Échec:** ' + title);
            }
            if (description) embed.setDescription(description);
            if (thumbnail) embed.setThumbnail(thumbnail);

            return embed;
        }
        case "pending": {
            let embed = new EmbedBuilder()
                .setColor('#676767')
                .setFooter({ text: client.user!.username, iconURL: client.user!.displayAvatarURL() })
                .setTimestamp();
            if (author) {
                if (author instanceof User) embed.setAuthor({ name: `${author.username}`, iconURL: author.displayAvatarURL() })
                else embed.setAuthor({ name: author.name, iconURL: author.iconURL, url: author.url });
            }
            if (title) {
                if (Array.isArray(title)) embed.setTitle('**En cours:** ' + title[0]).setURL(title[1]);
                else embed.setTitle('**En cours:** ' + title);
            }
            if (description) embed.setDescription(description);
            if (thumbnail) embed.setThumbnail(thumbnail);

            return embed;
        }
        case "info": {
            let embed = new EmbedBuilder()
                .setColor('#676767')
                .setFooter({ text: client.user!.username, iconURL: client.user!.displayAvatarURL() })
                .setTimestamp();
            if (author) {
                if (author instanceof User) embed.setAuthor({ name: `${author.username}`, iconURL: author.displayAvatarURL() })
                else embed.setAuthor({ name: author.name, iconURL: author.iconURL, url: author.url });
            }
            if (title) {
                if (Array.isArray(title)) embed.setTitle(title[0]).setURL(title[1]);
                else embed.setTitle(title);
            }
            if (description) embed.setDescription(description);
            if (thumbnail) embed.setThumbnail(thumbnail);

            return embed;
        }
    }
}

export function secondsToTimeString(secondsArg: number): string {
    const date = new Date(secondsArg * 1000);
    const days = date.getUTCDate() - 1,
        hours = date.getUTCHours(),
        minutes = date.getUTCMinutes(),
        seconds = date.getUTCSeconds(),
        milliseconds = date.getUTCMilliseconds();

    let segments = []

    if (days > 0) segments.push(days + ' jour' + ((days === 1) ? '' : 's'));
    if (hours > 0) segments.push(hours + ' heure' + ((hours === 1) ? '' : 's'));
    if (minutes > 0) segments.push(minutes + ' minute' + ((minutes === 1) ? '' : 's'));
    if (seconds > 0) segments.push(seconds + ' seconde' + ((seconds === 1) ? '' : 's'));
    if (milliseconds > 0) segments.push(milliseconds + ' milliseconde' + ((seconds === 1) ? '' : 's'));
    let text = segments.join(', '), replacement = ' et';
    return text.replace(/,([^,]*)$/, replacement + '$1');
}

export function msToTime(duration: number): string {
    let seconds = Math.floor((duration / 1000) % 60).toString(),
        minutes = Math.floor((duration / (1000 * 60)) % 60).toString(),
        hours = Math.floor((duration / (1000 * 60 * 60)) % 24).toString();

    hours = (parseInt(hours) < 10) ? "0" + hours : hours;
    minutes = (parseInt(minutes) < 10) ? "0" + minutes : minutes;
    seconds = (parseInt(seconds) < 10) ? "0" + seconds : seconds;

    return hours + ":" + minutes + ":" + seconds;
}

// Client login
client.login(config.token);