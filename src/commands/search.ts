//
// search command
//

import { CommandInteraction, Message, ChannelType, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } from "discord.js";
import { SlashCommandBuilder, SlashCommandStringOption } from "@discordjs/builders";
import { newEmbed } from "../index.js";
import ytsr from "ytsr";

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
            return interaction.reply({
                embeds: [newEmbed("error", interaction.user, "Vous n'avez pas l'autorisation d'exécuter cette commande ici !")],
                ephemeral: false
            });
        }

        await interaction.deferReply();

        const query = interaction.options.getString('chanson')!;

        const filters1 = await ytsr.getFilters(query);
        const filter1 = filters1.get('Type')?.get('Video');
        // avoid cases when there are nothing on the search results.
        if (!filter1?.url) return interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Aucun résultat pour: `" + query + "` !")] });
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

        // collector.on("collect", async button => {
        //     if (!button.guild) return;

        //     if (button.customId.startsWith("search_")) {
        //         const songNumber = parseInt(button.customId.substring(button.customId.indexOf("_") + 1));
        //         const song: any = results.items[songNumber - 1];

        //         if (!(button.member as GuildMember).voice.channel) return await button.update({ embeds: [newEmbed("error", button.user, "Vous devez d'abord rejoindre un salon vocal !")], components: [] });

        //         let queue = queues.get(button.guildId!);
        //         if (!queue && button.guild.me) {
        //             const channel: VoiceChannel | StageChannel = (button.member as GuildMember).voice.channel!;
        //             if (!channel.permissionsFor(button.guild.me).has(Permissions.FLAGS.CONNECT && Permissions.FLAGS.SPEAK))
        //                 return await button.update({ embeds: [newEmbed("error", button.user, "Les permissions de ce salon vocal sont insuffisantes !")], components: [] });
        //             if (channel.type !== "GUILD_VOICE" && channel.type !== "GUILD_STAGE_VOICE") return;
        //             queue = new Queue(joinVoiceChannel({
        //                 channelId: channel.id,
        //                 guildId: channel.guildId,
        //                 // @ts-ignore
        //                 adapterCreator: channel.guild.voiceAdapterCreator,
        //             }));
        //             queue.voiceChannel = channel;
        //             queue.textChannel = button.channel as TextChannel;
        //             queue.voiceConnection.on("error", console.warn);
        //             queues.set(button.guildId!, queue);

        //             await entersState(queue.voiceConnection, VoiceConnectionStatus.Ready, 20e3);

        //             if (queue.voiceChannel?.type == "GUILD_STAGE_VOICE") await button.guild.me?.voice.setSuppressed(false);
        //         }

        //         if (!queue)
        //             return await button.update({ embeds: [newEmbed("error", button.user, "Impossible de créer la file d'attente !")], components: [] });

        //         // Attempt to create a Track from the user's video URL
        //         const track = await Track.from(song.url, 'YouTube', button.member as GuildMember, {
        //             async onStart() {
        //                 if (queue && config.sendPlayingMessage && queue?.audioPlayer.state.status !== AudioPlayerStatus.Idle && !queue.playingMessage) {
        //                     await sendPlayingMessage(queue, queue.audioPlayer.state.resource.metadata as Track, interaction.user);
        //                 }
        //             },
        //             async onFinish() {
        //                 if (queue && queue.textChannel && queue.playingMessage) {
        //                     // boolean to check if the message was deleted using fecth with API errors ignored
        //                     const isDeleted = await queue.textChannel.messages.fetch(queue.playingMessage.id).catch(() => null) === null;

        //                     if (!isDeleted) {
        //                         queue.playingMessage.reactions.removeAll().catch(console.error);
        //                         let messageId = queue.playingMessage.id;
        //                         queue.playingMessage = undefined;
        //                         setTimeout(async () => {
        //                             await queue?.textChannel?.messages.cache.get(messageId)?.delete().catch(console.error);
        //                             deletedMessages.push(messageId);
        //                         }, 2500);
        //                     }
        //                 }
        //             },
        //             async onError(error) {
        //                 console.warn(error);
        //                 return button.update({ embeds: [newEmbed("error", button.user, "Une erreur est survenue lors de la lecture !", error.message)], components: [] }).catch(console.warn);
        //             },
        //         });

        //         // avoid cases when there are nothing on the search results.
        //         if (!track) return button.update({ embeds: [newEmbed("error", button.user, "Aucun résultat pour: `" + song.name + "` !")], components: [] });

        //         // Get the total length of the queue
        //         let totalLength = 0;
        //         queue.tracks.forEach((track: Track) => {
        //             if (track.duration == 0) totalLength = -1;
        //             if (track.duration !== -1) totalLength += track.duration;
        //         });

        //         // Reply a success message to the user and enqueue the track
        //         let embed = newEmbed("custom", button.user, "Ajouté à la file d'attente ⏱", `[${track.title}](${track.url})`, track.thumbnail, "RANDOM")
        //             .addField("Durée:", "`" + (track.duration === 0 ? "◉ En direct" : msToTime(track.duration)) + "`", true);
        //         if (queue.audioPlayer.state.status !== AudioPlayerStatus.Idle && queue.audioPlayer.state.resource) {
        //             let playingSongLength = (queue.audioPlayer.state.resource.metadata as Track).duration - queue.audioPlayer.state.resource.playbackDuration;
        //             embed = embed.addField("Temps avant lecture:", "`" + ((totalLength == -1 || playingSongLength <= 0) ? "Indéfini / ◉ En direct" : msToTime(totalLength + playingSongLength)) + "`", true)
        //                 .addField("Position:", "`" + (queue.audioPlayer.state.resource ? queue.tracks.length + 1 : 0) + "`", true);
        //         }
        //         await button.update({
        //             embeds: [embed],
        //             components: []
        //         });
        //         return queue.enqueue(track);
        //     }
        // });

        collector.on("end", async () => {
            const reply = await interaction.fetchReply() as Message;

            if (!reply || reply.activity == null) {
                interaction.editReply({ components: [] })
            }
        });
    } catch (error) { console.error(error); }
}