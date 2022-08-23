//
// voteskip command
//

import { CommandInteraction, SlashCommandBuilder } from "discord.js";
import { commands } from "../modules/commands.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("voteskip")
    .setDescription("Vote pour skip la chanson en cours de lecture.")

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;

    try {
        commands.get("skip")?.execute(interaction);
    } catch (error) { console.error(error); }
}