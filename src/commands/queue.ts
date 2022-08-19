//
// queue command
//

import { ChannelType, CommandInteraction, Message, MessageReaction, PermissionFlagsBits, TextChannel, User } from "discord.js";
import { SlashCommandBuilder, SlashCommandIntegerOption } from "@discordjs/builders";
import { AudioPlayerStatus } from '@discordjs/voice';
import { msToTime, newEmbed } from "../index.js";
import { queues, Track } from "../modules/music.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("queue")
    .setDescription("Afficher la file d'attente et la chanson en cours de lecture.")
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("page")
            .setDescription("Le numéro de la page de la queue à afficher.")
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

        if (interaction.channel instanceof TextChannel && !interaction.channel?.permissionsFor(interaction.guild.members.me!).has([PermissionFlagsBits.ManageMessages, PermissionFlagsBits.AddReactions]))
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Permissions insuffisantes !", "Il me manque l'autorisation d'ajouter des réactions dans ce salon.")] });

        const queue = queues.get(interaction.guildId!);

        if (!queue || !queue.audioPlayer || queue.audioPlayer.state.status === AudioPlayerStatus.Idle || !queue.audioPlayer.state.resource)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Rien n'est entrain de jouer ❌")] });

        let currentPage = 0;
        let totalPage = queue.tracks.length > 0 ? Math.ceil(queue.tracks.length / 10) : 1;

        let strChansons = queue.tracks.length + " chanson" + (queue.tracks.length !== 1 ? "s" : "");

        let strTotalLength = "Indéfini / ◉ En direct";
        let totalLength = 0;
        queue.tracks.forEach((track: Track) => {
            if (track.duration == 0) totalLength = -1;
            if (track.duration !== -1) totalLength += track.duration;
        });
        let playingSongLength = (queue.audioPlayer.state.resource.metadata as Track).duration - queue.audioPlayer.state.resource.playbackDuration;

        if (totalLength != -1 && playingSongLength > 0) {
            strTotalLength = msToTime(totalLength + playingSongLength);
        }

        let icons = [];
        if (queue.audioPlayer.state.status === AudioPlayerStatus.Paused) icons.push("⏸");
        if (queue.loop) icons.push("🔄");
        if (queue.loopSong) icons.push("🔂");
        if (queue.volume === 0) icons.push("🔇")
        const strPlayingStatus = icons.join(" • ");

        const generateEmbed = (start: number) => {
            let i = 1;
            const current = queue.tracks.slice(start * 10, start * 10 + 10)
                .map((track: Track) =>
                    (" **" + (start * 10 + i++) + " - **") + `[${track.title.substring(0, 75).replace(/[\[\]']+/g, '')}](${track.url}) | ${"``" + (track.duration === 0 ? "◉ En direct" : new Date(track.duration).toISOString().substr(11, 8))}` + "`` | " + track.requester.toString()
                ).join("\n\n");

            let embed = newEmbed("custom", interaction.user, `File d'attente - ${start + 1}/${totalPage} 📃`, undefined, undefined, '#CCD5DC');
            if (queue.audioPlayer.state.status !== AudioPlayerStatus.Idle)
                embed = embed.setDescription("**En cours - **[" + (queue.audioPlayer.state.resource.metadata as Track).title + "](" + (queue.audioPlayer.state.resource.metadata as Track).url + ") | ``" + ((queue.audioPlayer.state.resource.metadata as Track).duration === 0 ? "◉ En direct" : new Date((queue.audioPlayer.state.resource.metadata as Track).duration).toISOString().substr(11, 8)) + "`` | " + (queue.audioPlayer.state.resource.metadata as Track).requester.toString() + "\n\n");

            // Bottom
            return embed.setDescription(
                embed.data.description + (queue.tracks.length > 0 ? current + "\n\n" : "") +
                "**" + strChansons + " | " + strTotalLength + (strPlayingStatus !== "" ? (" • " + strPlayingStatus) : "") + "**"
            );
        }

        if (interaction.options.get('page')) {
            if (interaction.options.getInteger('page')! < 1) return interaction.reply({ embeds: [newEmbed("error", interaction.user, 'Impossible de trouver la page demandée !', 'Le numéro de la page ne peut pas être inférieur à 1.')], ephemeral: true });
            if (interaction.options.getInteger('page')! > totalPage) return interaction.reply({ embeds: [newEmbed("error", interaction.user, 'Impossible de trouver la page demandée !', 'Il y a seulement ' + totalPage + ' page' + (totalPage > 1 ? 's.' : '.'))], ephemeral: true });

            return interaction.reply({ embeds: [generateEmbed(interaction.options.getInteger('page')! - 1)] });
        }

        await interaction.deferReply();
        await interaction.editReply({ embeds: [generateEmbed(currentPage)] });

        let reply = await interaction.fetchReply() as Message;

        if (totalPage <= 1) return;

        try {
            await reply.react("⬅");
            await reply.react("⏹");
            await reply.react("➡");
        } catch (error: any) {
            await interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Une erreur est survenue lors de l'exécution de votre commande !", error.message)] });
            return console.log(error);
        }

        const filter = (reaction: MessageReaction, user: User) => ["⬅", "⏹", "➡"].includes(reaction.emoji.name!) && interaction.user.id === user.id;
        const collector = reply.createReactionCollector({ filter, time: 80000 });

        collector.on("collect", async (reaction) => {
            try {
                await reaction.users.remove(interaction.user.id);
                switch (reaction.emoji.name) {
                    case "➡": {
                        if (currentPage < totalPage - 1) {
                            currentPage++;
                            await reply.edit({ embeds: [generateEmbed(currentPage)] });
                        }
                        return;
                    }
                    case "⬅": {
                        if (currentPage !== 0) {
                            --currentPage;
                            await reply.edit({ embeds: [generateEmbed(currentPage)] });
                        }
                        return;
                    }
                }

                collector.stop();
                await reaction.message.reactions.removeAll();
            } catch (error: any) {
                await interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Une erreur est survenue lors de l'exécution de votre commande !", error.message)] });
            }
        });

        collector.on("end", async () => {
            let message = await interaction.fetchReply() as Message;
            
            if (!message != null)
                reply.reactions.removeAll()
        });

    } catch (error) { console.error(error); }
}