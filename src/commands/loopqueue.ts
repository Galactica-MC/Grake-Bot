//
// loopqueue command
//

import { ChannelType, CommandInteraction, GuildMember } from "discord.js";
import { SlashCommandBuilder } from "@discordjs/builders";
import { AudioPlayerStatus } from "@discordjs/voice";
import { newEmbed } from "../index.js";
import { canModifyQueue, queues } from "../modules/music.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("loopqueue")
    .setDescription("Mettre en boucle la file d'attente.");

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;
    
    try {
        if (!interaction.channel || interaction.channel.type === ChannelType.DM || !interaction.guild || !interaction.member) {
            return interaction.reply({
                embeds: [newEmbed("error", interaction.user, "Vous n'avez pas l'autorisation d'exécuter cette commande ici !")],
                ephemeral: false
            });
        }

        const queue = queues.get(interaction.guildId!);

        if (!queue || !queue.audioPlayer || queue.audioPlayer.state.status === AudioPlayerStatus.Idle || !queue.audioPlayer.state.resource)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Rien n'est entrain de jouer ❌")] });
        if (!canModifyQueue(interaction.member as GuildMember))
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez être dans le même salon vocal que moi !")] });

        // turn off loopSong
        queue.loopSong = false;
        if (queue.playingMessage?.reactions.cache.has("🔂")) await queue.playingMessage.reactions.cache.get("🔂")?.remove();

        queue.loop = !queue.loop;
        if (queue.playingMessage?.reactions.cache.has("🔁")) await queue.playingMessage.reactions.cache.get("🔁")?.remove();
        if (queue.loop) await queue.playingMessage?.react("🔁");

        return interaction.reply({ embeds: [newEmbed("success", interaction.user, "La lecture en boucle a été " + (queue.loop ? "activée" : "désactivée") + " 🔁")] });
    } catch (error) { console.error(error); }
}
