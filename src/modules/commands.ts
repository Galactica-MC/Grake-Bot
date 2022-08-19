//
// Commands module
//

import { Client, Collection, Interaction } from "discord.js";
import type { SlashCommandBuilder } from "@discordjs/builders";
import { config } from "../index.js";
import fs from 'fs';

export const commands: Collection<string, Command> = new Collection;

export const name = "Commands";

export class Command {
    data!: SlashCommandBuilder;
    category?: string;
    perm?: string;
    usage?: string;
    hide?: boolean;
    execute!: (interaction: Interaction) => void;
}

export async function load(client: Client) {
    // client.application?.commands.set([]); //Unset
    // client.guilds.cache.get(config.guildId)?.commands.set([]); //Unset

    const commandFiles = fs.readdirSync("dist/commands").filter((file: string) => file.endsWith('.js'));

    let numberOfLoadedCommands = 0;
    for (const file of commandFiles) {
        const imported = import("./../commands/" + file);

        imported.then(command => {
            if (!command.data.name) {
                console.error("[" + name + "] " + "Error: Unable to load " + file + " command!");
                return;
            }

            const isDisabled = config.disabledCommands.includes(command.data.name);

            numberOfLoadedCommands++;

            // Log that the module is loading
            console.log("[" + name + "] " + (isDisabled ? "Ignoring disabled " : "Loading ") + "command: " + command.data.name + " (" + numberOfLoadedCommands + "/" + commandFiles.length + ")");

            // Don't load disabled modules
            if (isDisabled) return;

            commands.set(command.data.name.toLowerCase(), command);
        });
    }

    client.on('interactionCreate', async interaction => {
        // Return if it's not a command.
        if (!interaction.isCommand()) return;

        // Return if the requester is not the client or is a bot.
        if (interaction.user.bot && interaction.user === client.user) return;

        // Execute the interaction.
        commands.get(interaction.commandName)?.execute(interaction);
    });
}