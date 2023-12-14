//
// search command
//

import { CommandInteraction, Message, ChannelType, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, VoiceChannel, StageChannel, PermissionFlagsBits, TextChannel, GuildMember } from "discord.js";
import { SlashCommandBuilder, SlashCommandStringOption } from "@discordjs/builders";
import config, { deletedMessages, msToTime, newEmbed } from "../index.js";
import ytsr from "ytsr";
import { Queue, Track, queues, sendPlayingMessage } from "../modules/music.js";
import { AudioPlayerStatus, VoiceConnectionStatus, entersState, joinVoiceChannel } from "@discordjs/voice";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("search")
    .setDescription("Rechecher et sélectionner une chansons à écouter.")
    .addStringOption((builder: SlashCommandStringOption) => {
        return builder.setName("chanson")
            .setDescription("La chanson recherchée.")
            .setRequired(true);
    });

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;

    try {
        if (!interaction.channel || interaction.channel.type === ChannelType.DM || !interaction.guild || !interaction.member) {
            return await interaction.reply({
                embeds: [newEmbed("error", interaction.user, "Vous n'avez pas l'autorisation d'exécuter cette commande ici !")],
                ephemeral: false
            });
        }

        await interaction.deferReply();

        const query = interaction.options.getString('chanson')!;

        const filters1 = await ytsr.getFilters(query);
        const filter1 = filters1.get('Type')?.get('Video');

        // avoid cases when there are nothing on the search results.
        if (!filter1?.url)
            return await interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Aucun résultat pour: `" + query + "` !")] });

        const results = await ytsr(filter1.url, { limit: 10 });
        let array = '';
        let embed = new EmbedBuilder();
        const actionRow1 = new ActionRowBuilder<ButtonBuilder>();
        const actionRow2 = new ActionRowBuilder<ButtonBuilder>();
        for (let n = 0; n < 10; n++) {
            array += "**" + (n + 1).toString().padStart(2, '0') + ")** [" + (results.items[n] as any).title.substring(0, 55).replace(/[\[\]']+/g, '') + "](" + (results.items[n] as any).url + ") | ``" + ((results.items[n] as any).duration !== null ? (results.items[n] as any).duration : "◉ En direct") + "``\n";
            embed = newEmbed("custom", interaction.user, 'Recherche - ``' + query + '`` 🔍', array);
            actionRow1.addComponents(
                new ButtonBuilder()
                    .setCustomId(`search_${n + 1}`)
                    .setLabel(`${(n + 1).toString().padStart(2, '0')}`)
                    .setStyle(ButtonStyle.Primary)
            );
            actionRow2.addComponents(
                new ButtonBuilder()
                    .setCustomId(`search_${n + 6}`)
                    .setLabel(`${(n + 6).toString().padStart(2, '0')}`)
                    .setStyle(ButtonStyle.Primary)
            );
            if (actionRow2.components.length > 5) actionRow2.components.length = 5;
            if (actionRow1.components.length > 5) actionRow1.components.length = 5;
        }

        embed.setDescription(array + "\nUtilisez les boutons ci-dessous pour ajouter une chanson à la file d'attente.");
        await interaction.editReply({ embeds: [embed], components: [actionRow1, actionRow2] });

        const filter = (i: any) => i.user.id === interaction.user.id;
        const collector = interaction.channel?.createMessageComponentCollector({ filter, time: 45000 })!;

        collector.on("collect", async button => {
            if (!button.guild) return;

            if (button.customId.startsWith("search_")) {
                const songNumber = parseInt(button.customId.substring(button.customId.indexOf("_") + 1));
                const song: any = results.items[songNumber - 1];

                createQueue(song);

                await button.update({
                    components: []
                });
            }
        });

        collector.on("end", async () => {
            const reply = await interaction.fetchReply() as Message;

            if (!reply || reply.activity == null) {
                interaction.editReply({ components: [] })
            }
        });


    async function createQueue(song: any) {
        const botMember = interaction.guild!.members.me;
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

            try {
                // Attempt to create a Track from the user's video URL
                const track = await Track.from(song.url, undefined, interaction.member as GuildMember, {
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
                    return interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Impossible de récupérer la chanson !")] });
    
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
        }
    } catch (error) { console.error(error); }
}