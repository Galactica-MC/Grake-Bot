import { Routes } from "discord.js";
import { createRequire } from "module";
import { REST } from '@discordjs/rest';
import { generateDependencyReport } from '@discordjs/voice';
const require = createRequire(import.meta.url);
const config = require('../config.json');
import fs from 'node:fs';

const commands: any[] = [];

const commandFiles = fs.readdirSync("dist/commands").filter((file: any) => file.endsWith('.js'));
(async () => {
  try {
    for (const file of commandFiles) {
        const imported = import("./commands/" + file);
    
        await imported.then(command => {
            if (!command.data.name || config.disabledCommands.includes(command.data.name)) return;
    
            commands.push(command.data.toJSON());
        });
    }
    
    const rest = new REST({ version: '10' }).setToken(config.token);

    console.log('Started refreshing application (/) commands.');

    await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body: commands });

    //// global commands
    // await await rest.put(
    //     Routes.applicationCommands(config.clientId),
    //     { body: commands },
    // );

    console.log('Successfully reloaded application (/) commands.');
  } catch (error) {
    console.error(error);
  }
})();

console.log(generateDependencyReport());