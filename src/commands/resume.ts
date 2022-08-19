//
// resume command
//

import { ChannelType, CommandInteraction, GuildMember } from "discord.js";
import { SlashCommandBuilder } from "@discordjs/builders";
import { AudioPlayerStatus } from "@discordjs/voice";
import { newEmbed } from "../index.js";
import { canModifyQueue, queues, sendPlayingMessage, Track } from "../modules/music.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("resume")
    .setDescription("Reprendre la lecture de la musique en cours.");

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
        if (queue.audioPlayer.state.status !== AudioPlayerStatus.Paused)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "La lecture n'est pas en pause !")] });

        await interaction.deferReply();

        queue.audioPlayer.unpause();

        if (queue.textChannel && queue.playingMessage) {
            // boolean to check if the message was deleted using fecth with API errors ignored
            const isDeleted = await queue.textChannel.messages.fetch(queue.playingMessage?.id).catch(() => null) === null;

            if (!isDeleted) {
                if (queue.playingMessage.reactions.cache.has("⏸")) queue.playingMessage.reactions.cache.get("⏸")!.remove();
            } else {
                const track: Track = queue.audioPlayer.state.resource.metadata as Track
                sendPlayingMessage(queue, track, track.requester.user);
            }
        }

        await interaction.editReply({ embeds: [newEmbed("success", interaction.user, "La lecture a été reprise ▶")] });
    } catch (error) { console.error(error); }
}