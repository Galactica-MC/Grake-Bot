//
// skip command
//

import { ChannelType, CommandInteraction, GuildMember } from "discord.js";
import { SlashCommandBuilder, SlashCommandIntegerOption } from "@discordjs/builders";
import { AudioPlayerStatus } from "@discordjs/voice";
import { newEmbed } from "../index.js";
import { canModifyQueue, queues } from "../modules/music.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("skip")
    .setDescription("Skip la chanson en cours de lecture.")
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("nombre")
            .setDescription("Nombre de chansons à skip.")
            .setRequired(false);
    });

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;
    
    try {
        if (!interaction.channel || interaction.channel.type === ChannelType.DM || !interaction.guild || !interaction.member) {
            return interaction.reply({
                embeds: [newEmbed("error", interaction.user, "Vous n'avez pas l'autorisation d'exécuter cette commande ici !")],
                ephemeral: false
            });
        }

        if (!canModifyQueue(interaction.member as GuildMember))
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez être dans le même salon vocal que moi !")] });

        const queue = queues.get(interaction.guildId!);
        if (!queue || !queue.audioPlayer || queue.audioPlayer.state.status === AudioPlayerStatus.Idle || !queue.audioPlayer.state.resource)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Il n'y a rien à skip.")] });

        await interaction.deferReply();

        const number = interaction.options.getInteger("nombre");

        if (!number || number === 1) {
            if (queue.skipVotes.includes(interaction.user.id))
                return interaction.followUp({ embeds: [newEmbed("error", interaction.user, "Vous avez déjà voté pour skipper cette chanson !")] });

            const votesLeft = queue.voteSkip(interaction.user.id);

            if (votesLeft === null)
                return interaction.editReply({ embeds: [newEmbed("success", interaction.user, "La chanson a été skip ⏭")] });

            // envoie un message contenant le nombre de votes restants
            return interaction.editReply({ embeds: [newEmbed("success", interaction.user, "Vous avez voté pour skipper la chanson ⏭\nEncore " + (votesLeft > 1 ? votesLeft + " votes sont requis." : "un vote est requis."))] });  
        } else if (number > 1) {
            // si le joueur n'est pas seul dans le salon vocal
            if ((interaction.member as GuildMember).voice.channel?.members.size! > 2) 
                return interaction.followUp({ embeds: [newEmbed("error", interaction.user, "Vous ne pouvez pas skipper plusieurs chansons en même temps si vous n'êtes pas seul dans le salon vocal !")] });

            const skiped: boolean = queue.skipTo(number);

            if (!skiped)
                return interaction.followUp({ embeds: [newEmbed("error", interaction.user, "Vous ne pouvez pas skipper plus de chansons que ce qui est en attente !")] });

            return interaction.followUp({ embeds: [newEmbed("success", interaction.user, "Les chansons ont été skip ⏭")] });
        }

        await interaction.editReply({ embeds: [newEmbed("error", interaction.user, 'Mauvaise utilisation !', 'Veuillez respecter le format: ``/skip [nombre]``')] });
    } catch (error) { console.error(error); }
}