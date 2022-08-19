//
// playlist command
//

import { ChannelType, CommandInteraction, GuildMember, PermissionFlagsBits, StageChannel, TextChannel, VoiceChannel } from "discord.js";
import { SlashCommandBuilder, SlashCommandIntegerOption, SlashCommandStringOption } from "@discordjs/builders";
import { joinVoiceChannel, entersState, VoiceConnectionStatus, AudioPlayerStatus } from '@discordjs/voice';
import config, { deletedMessages, isStaff, msToTime, newEmbed } from "../index.js";
import { Playlist, Queue, queues, sendPlayingMessage, Track } from "../modules/music.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("playlist")
    .setDescription("Écouter une playlist venant de YouTube ou SoundCloud.")
    .addStringOption((builder: SlashCommandStringOption) => {
        return builder.setName("playlist")
            .setDescription("L'URL, le nom ou le numéro de la playlist à jouer.")
            .setRequired(true);
    })
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("limite")
            .setDescription("Le nombre de chansons à utiliser.")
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

        let query = (interaction.options.getString("playlist") || interaction.options.getString("chanson"))!;
        let limit = config.max_playlist_size || 10;
        if (interaction.options.get('limite') && interaction.options.getInteger('limite')! > 0) {
            if (interaction.options.getInteger('limite')! < limit || isStaff(interaction.member as GuildMember)) limit = interaction.options.getInteger('limite');
        }

        if (!(interaction.member as GuildMember).voice.channel)
            return await interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez d'abord rejoindre un salon vocal !")] });

        let queue = queues.get(interaction.guildId!);
        if (!queue && interaction.guild.members.me) {
            const channel: VoiceChannel | StageChannel = (interaction.member as GuildMember).voice.channel!;
            if (!channel.permissionsFor(interaction.guild.members.me).has(PermissionFlagsBits.Connect && PermissionFlagsBits.Speak))
                return await interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Les permissions de ce salon vocal sont insuffisantes !")] });
            if (channel.type !== ChannelType.GuildVoice && channel.type !== ChannelType.GuildStageVoice) return;
            queue = new Queue(joinVoiceChannel({
                channelId: channel.id,
                guildId: channel.guildId,
                adapterCreator: channel.guild.voiceAdapterCreator,
            }));
            queue.voiceChannel = channel;
            queue.textChannel = interaction.channel as TextChannel;
            queue.voiceConnection.on("error", console.warn);
            queues.set(interaction.guildId!, queue);

            await entersState(queue.voiceConnection, VoiceConnectionStatus.Ready, 20e3);

            if (queue.voiceChannel?.type == ChannelType.GuildStageVoice)
                await interaction.guild.members.me.voice.setSuppressed(false);
        }

        if (!queue || !interaction.guild.members.me?.voice.channelId)
            return await interaction.reply({ embeds: [newEmbed("error", interaction.user, "Impossible de créer la file d'attente !")] });

        await interaction.reply({
            embeds: [newEmbed("custom", interaction.user, "Recherche en cours pour `" + query + "` 🔎")],
        }).catch(console.error);

        try {
            // Fetch the playlist if the query is a valid playlist number
            if (parseInt(query) > 0 && parseInt(query) <= config.playlists.length) {
                await interaction.editReply({
                    embeds: [newEmbed("custom", interaction.user, "Récupération de la playlist #" + query + "...")],
                });
                query = config.playlists[parseInt(query) - 1];
            }

            // Attempt to create a Track from the user's video URL
            const playlist = await Playlist.from(query, undefined, limit, (interaction.member as GuildMember), {
                async onStart() {
                    if (queue && config.sendPlayingMessage && queue?.audioPlayer.state.status !== AudioPlayerStatus.Idle && !queue.playingMessage) {
                        await sendPlayingMessage(queue, queue.audioPlayer.state.resource.metadata as Track, interaction.user);
                    }
                },
                async onFinish() {
                    if (queue && queue.textChannel && queue.playingMessage) {
                        // boolean to check if the message was deleted using fecth with API errors ignored
                        const isDeleted = await queue.textChannel.messages.fetch(queue.playingMessage.id).catch(() => null) === null;

                        if (!isDeleted) {
                            queue.playingMessage.reactions.removeAll().catch(console.error);
                            let messageId = queue.playingMessage.id;
                            queue.playingMessage = undefined;
                            setTimeout(async () => {
                                await queue?.textChannel?.messages.cache.get(messageId)?.delete().catch(console.error);
                                deletedMessages.push(messageId);
                            }, 2500);
                        }
                    }
                },
                async onError(error) {
                    console.warn(error);

                    return interaction.followUp({ embeds: [newEmbed("error", interaction.user, "Une erreur est survenue lors de la lecture !", error.message)] }).catch(console.warn);
                },
            });

            // avoid cases when there are nothing on the search results.
            if (!playlist || playlist.tracks.length == 0)
                return interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Aucun résultat pour: `" + query + "` !")] });

            // Get the total length of the queue
            let totalLength = 0;
            queue.tracks.forEach((track: Track) => {
                if (track.duration == 0) totalLength = -1;
                if (track.duration !== -1) totalLength += track.duration;
            });

            // Reply a success message to the user and enqueue the tracks
            let embed = newEmbed("custom", interaction.user, "Playlist ajoutée à la file d'attente ⏱", `[${playlist.title}](${playlist.url})`, playlist.thumbnail, "Random")
                .addFields(
                    { name: "Nombre de chansons utilisées:", value: "`" + playlist.tracks.length + "`" },
                    { name: "Durée:", value: "`" + msToTime(playlist.duration) + "`", inline: true },
                );
            if (queue.audioPlayer.state.status !== AudioPlayerStatus.Idle && queue.audioPlayer.state.resource) {
                let playingSongLength = (queue.audioPlayer.state.resource.metadata as Track).duration - queue.audioPlayer.state.resource.playbackDuration;
                embed = embed.addFields(
                    { name: "Temps avant lecture:", value: "`" + ((totalLength == -1 || playingSongLength <= 0) ? "Indéfini / ◉ En direct" : msToTime(totalLength + playingSongLength)) + "`", inline: true },
                    { name: "Positions:", value: "`" + (queue.audioPlayer.state.resource ? queue.tracks.length + 1 : 0) + (playlist.tracks.length > 1 ? ("-" + (queue.audioPlayer.state.resource ? queue.tracks.length + playlist.tracks.length : queue.tracks.length + playlist.tracks.length - 1)) : "") + "`", inline: true }
                );
            }
            await interaction.editReply({
                embeds: [embed],
            });

            return playlist.tracks.forEach((track: Track) => queue?.enqueue(track));
        } catch (error: any) {
            console.warn(error);

            return interaction.followUp({ embeds: [newEmbed("error", interaction.user, "Une erreur est survenue lors de l'exécution !", error.message)] });
        }
    } catch (error) { console.error(error); }
}