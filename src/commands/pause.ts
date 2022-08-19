//
// pause command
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
    .setName("pause")
    .setDescription("Mettre en pause la musique en cours.");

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
        if (queue.audioPlayer.state.status === AudioPlayerStatus.Paused)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "La musique est déjà en pause !")] });

        await interaction.deferReply();

        queue.audioPlayer.pause();

        if (queue.textChannel && queue.playingMessage) {
            // boolean to check if the message was deleted using fecth with API errors ignored
            const isDeleted = await queue.textChannel.messages.fetch(queue.playingMessage?.id).catch(() => null) === null;

            if (!isDeleted)
                await queue.playingMessage.react("⏸");
        }

        await interaction.editReply({ embeds: [newEmbed("success", interaction.user, "La musique a été mise en pause **⏸**")] });
    } catch (error) { console.error(error); }
}