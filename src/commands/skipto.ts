//
// skipto command
//

import { CommandInteraction, SlashCommandBuilder, SlashCommandIntegerOption } from "discord.js";
import { commands } from "../modules/commands.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("skipto")
    .setDescription("Skip toutes les chansons jusqu'à celle souhaitée.")
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("nombre")
            .setDescription("Numéro de la chanson souhaitée.")
            .setRequired(true);
    });

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;

    try {
        commands.get("skip")?.execute(interaction);
    } catch (error) { console.error(error); }
}