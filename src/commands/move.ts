//
// move command
//

import { ChannelType, CommandInteraction, GuildMember } from "discord.js";
import { SlashCommandBuilder, SlashCommandIntegerOption } from "@discordjs/builders";
import { AudioPlayerStatus } from "@discordjs/voice";
import { deletedMessages, newEmbed } from "../index.js";
import { canModifyQueue, queues } from "../modules/music.js";
import { arrayMoveImmutable } from 'array-move';

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("move")
    .setDescription("Déplacer une chanson dans la file d'attente.")
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("chanson")
            .setDescription("Le numéro de la chanson à déplacer.")
            .setRequired(true);
    })
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("destination")
            .setDescription("Le numéro de destination.")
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

        const queue = queues.get(interaction.guildId!);

        if (!queue || !queue.audioPlayer || queue.audioPlayer.state.status === AudioPlayerStatus.Idle || !queue.audioPlayer.state.resource)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "La file d'attente est vide ❌")] });
        if (!canModifyQueue(interaction.member as GuildMember))
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez être dans le même salon vocal que moi !")] });

        await interaction.deferReply();

        if (interaction.options.get('chanson') && interaction.options.getInteger('chanson')! >= 1) {
            let track = queue.tracks[0]!;

            queue.tracks = arrayMoveImmutable(queue.tracks, 0, interaction.options.getInteger('chanson')!);

            if (queue.playingMessage && !deletedMessages.includes(queue.playingMessage.id)) {
                let id = queue.playingMessage.id;
                await queue.playingMessage.delete();
                deletedMessages.push(id)
            }

            await interaction.editReply({ embeds: [newEmbed("success", interaction.user, '``' + track.title + "`` a été déplacé vers la position " + interaction.options.getInteger('chanson') + " de la file d'attente.")] });

            //return await play(queue.tracks[0], message, client);
        } else if (interaction.options.getInteger('destination') && interaction.options.getInteger('chanson')! >= 0 && interaction.options.getInteger('destination')! >= 0) {
            let song = queue.tracks[interaction.options.getInteger('chanson')!];

            if (!song) return;

            const successMessage = newEmbed("success", interaction.user, '``' + song.title + "`` a été déplacé vers la position " + (interaction.options.getInteger('destination') === 0 ? 0 : interaction.options.getInteger('destination')) + " de la file d'attente.");

            queue.tracks = arrayMoveImmutable(queue.tracks, interaction.options.getInteger('chanson')!, interaction.options.getInteger('destination')!);

            if (interaction.options.getInteger('chanson') === 0 || interaction.options.getInteger('destination') === 0) {
                if (queue.playingMessage && !deletedMessages.includes(queue.playingMessage.id)) {
                    let id = queue.playingMessage.id;
                    await queue.playingMessage.delete();
                    deletedMessages.push(id)
                }

                await interaction.editReply({ embeds: [successMessage] });

                //return await play(queue.songs[0], message, client);
            }

            return interaction.editReply({ embeds: [successMessage] });
        }

        await interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Mauvaise utilisation !", "Veuillez utiliser des numéros de chanson valides.")] });
    } catch (error) { console.error(error); }
}