//
// play command
//

import { CommandInteraction, GuildMember, StageChannel, TextChannel, VoiceChannel, ChannelType, PermissionFlagsBits } from "discord.js";
import { SlashCommandBuilder, SlashCommandStringOption } from "@discordjs/builders";
import { joinVoiceChannel, entersState, VoiceConnectionStatus, AudioPlayerStatus } from '@discordjs/voice';
import config, { newEmbed, msToTime, deletedMessages } from "../index.js";
import { Queue, queues, sendPlayingMessage, Track } from "../modules/music.js";
import { commands } from "../modules/commands.js";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const scdl = require("soundcloud-downloader").default;

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("play")
    .setDescription("Écouter de la musique depuis YouTube ou SoundCloud.")
    .addStringOption((builder: SlashCommandStringOption) => {
        return builder.setName("chanson")
            .setDescription("L'URL ou le nom de la chanson à jouer.")
            .setRequired(true);
    });

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;

    try {
        if (!interaction.channel || interaction.channel.type !== ChannelType.GuildText || !interaction.guild || !interaction.guildId || !interaction.member) {
            return interaction.reply({
                embeds: [newEmbed("error", interaction.user, "Vous n'avez pas l'autorisation d'exécuter cette commande ici !")],
                ephemeral: false
            });
        }

        if (!interaction.channel.permissionsFor(interaction.guild.members.me!).has([PermissionFlagsBits.ManageMessages, PermissionFlagsBits.AddReactions]))
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Permissions insuffisantes !", "Il me manque l'autorisation d'ajouter des réactions dans ce salon.")] });

        const query = interaction.options.getString("chanson")!;

        // VIDEO REGEX /(?:https?:\/\/)?(?:www\.)?(?:m\.)?(?:music\.)?youtu(?:be)?\.(?:com|be)\/watch\?(?:v=)([a-zA-Z0-9_-]{11})/;
        const YouTubePlaylistRegex = /(?:https?:\/\/)?(?:www\.)?(?:m\.)?(?:music\.)?youtu(?:be)?\.(?:com|be)\/playlist\?(?:list=)([a-zA-Z0-9_-]{34})/;
        const SpotifyPlaylistRegex = /^.*(https:\/\/open\.spotify\.com\/playlist)([^#]*).*/gi;

        if (YouTubePlaylistRegex.test(query)) {
            return commands.get("playlist")?.execute(interaction);
        } else if (scdl.isPlaylistURL(query)) {
            return commands.get("playlist")?.execute(interaction);
        } else if (SpotifyPlaylistRegex.test(query)) {
            return commands.get("playlist")?.execute(interaction);
        }

        const botMember = interaction.guild.members.me;
        let queue = queues.get(interaction.guildId!);

        if (botMember) {
            const channel: VoiceChannel | StageChannel | null = (interaction.member as GuildMember).voice.channel;

            if (!channel)
                return await interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez d'abord rejoindre un salon vocal !")] });

                if (queue && botMember.voice.channelId !== null && botMember.voice.channelId !== channel.id)
                return await interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez être dans le même salon vocal que moi !")] });

            if (channel.type !== ChannelType.GuildVoice && channel.type !== ChannelType.GuildStageVoice)
                return await interaction.reply({ embeds: [newEmbed("error", interaction.user, "Ce salon vocal n'est pas compatible !")] });
            
            if (!channel.permissionsFor(botMember).has(PermissionFlagsBits.Connect && PermissionFlagsBits.Speak))
                return await interaction.reply({ embeds: [newEmbed("error", interaction.user, "Les permissions de ce salon vocal sont insuffisantes !")] });

            if (!queue) {
                queue = new Queue(joinVoiceChannel({
                    channelId: channel.id,
                    guildId: channel.guildId,
                    adapterCreator: channel.guild.voiceAdapterCreator,
                }));

                queue.textChannel = interaction.channel as TextChannel;

                console.log("No queue " + interaction.guildId);
            } else if (botMember.voice.channelId == null) {
                queue.voiceConnection = joinVoiceChannel({
                    channelId: channel.id,
                    guildId: channel.guildId,
                    adapterCreator: channel.guild.voiceAdapterCreator,
                });

                console.log("Queue but not connected " + interaction.guildId);
            }

            queue.voiceChannel = channel;
            queue.voiceConnection.on("error", console.warn);
            queues.set(interaction.guildId!, queue);

            await entersState(queue.voiceConnection, VoiceConnectionStatus.Ready, 20e3);

            if (queue.voiceChannel.type == ChannelType.GuildStageVoice && botMember.voice.suppress)
                await botMember.voice.setSuppressed(false);
        }

        if (!queue || botMember?.voice.channelId == null)
            return await interaction.reply({ embeds: [newEmbed("error", interaction.user, "Impossible de créer la file d'attente !")] });

        await interaction.reply({
            embeds: [newEmbed("custom", interaction.user, "Recherche en cours pour `" + query + "` 🔎")],
        }).catch(console.error);

        try {
            // Attempt to create a Track from the user's video URL
            const track = await Track.from(query, undefined, interaction.member as GuildMember, {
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
                                if (queue && queue.textChannel) {
                                    await queue.textChannel.messages.cache.get(messageId)?.delete().catch(console.error);
                                    deletedMessages.push(messageId);
                                }
                            }, 2500);
                        }
                    }
                },
                async onError(error) {
                    console.warn(error);

                    if (queue && queue.textChannel) {
                        if (interaction.isRepliable())
                            interaction.followUp({ embeds: [newEmbed("error", interaction.user, "Une erreur est survenue lors de la lecture !", error.message)] });
                        else
                            queue.sendMessage({ embeds: [newEmbed("error", undefined, "Une erreur est survenue lors de la lecture !", error.message)] });
                    }
                },
            });

            // avoid cases when there are nothing on the search results.
            if (!track)
                return interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Aucun résultat pour: `" + query + "` !")] });

            // Get the duration of the queue
            const duration = queue.getDuration(true);

            // Reply a success message to the user and enqueue the track
            let embed = newEmbed("custom", interaction.user, "Ajouté à la file d'attente ⏱", `[${track.title}](${track.url})`, track.thumbnail, "Random")
                .addFields({ name: "Durée:", value: "`" + (track.duration === null ? "◉ En direct" : msToTime(track.duration)) + "`", inline: true });
                
            if (queue.audioPlayer.state.status !== AudioPlayerStatus.Idle && queue.audioPlayer.state.resource) {
                embed = embed.addFields(
                    { name: "Temps avant lecture:", value: "`" + (duration === null ? "Indéfini / ◉ En direct" : msToTime(duration)) + "`", inline: true },
                    { name: "Position:", value: "`" + (queue.audioPlayer.state.resource ? queue.tracks.length + 1 : 0) + "`", inline: true }
                );
            }

            await interaction.editReply({
                embeds: [embed],
            });

            return queue.enqueue(track);
        } catch (error: any) {
            console.warn(error);

            return interaction.followUp({ embeds: [newEmbed("error", interaction.user, "Une erreur est survenue lors de l'exécution !", error.message)] });
        }
    } catch (error) { console.error(error); }
}