//
// remove command
//

import { ChannelType, CommandInteraction, GuildMember } from "discord.js";
import { SlashCommandBuilder, SlashCommandStringOption } from "@discordjs/builders";
import { AudioPlayerStatus } from "@discordjs/voice";
import { newEmbed } from "../index.js";
import { canModifyQueue, queues } from "../modules/music.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("remove")
    .setDescription("Retirer des chansons de la file d'attente.")
    .addStringOption((builder: SlashCommandStringOption) => {
        return builder.setName("numéros")
            .setDescription("Les numéros des chansons à supprimer.")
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

        const queue = queues.get(interaction.guildId!);

        if (!queue || !queue.audioPlayer || queue.audioPlayer.state.status === AudioPlayerStatus.Idle || !queue.audioPlayer.state.resource)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "La file d'attente est vide ❌")] });

        if (!canModifyQueue(interaction.member as GuildMember))
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez être dans le même salon vocal que moi !")] });

        const input = interaction.options.getString('numéros')!;

        const numbers: number[] = [];
        for (const [, beginStr, endStr] of input.matchAll(/(\d+)(?:-(\d+))?/g)) {
            const [begin, end] = [beginStr, endStr].map(Number);
            numbers.push(begin!);
            if (endStr !== undefined) {
                for (let num = begin; num! <= end!; num!++) {
                    numbers.push(num!);
                }
            }
        }

        if (numbers && Math.min(...numbers) >= 0 && Math.max(...numbers) <= queue.tracks.length) {
            let isSongSkipped = false;

            let numDeletedTracks = 0;
            for (const number of numbers.sort((a, b) => b - a)) {
                if (number === 0) {
                    isSongSkipped = true
                } else {
                    queue.tracks.splice(number - 1, 1);
                    numDeletedTracks++;
                }
            }

            if (isSongSkipped) {
                queue.loopSong = false;
                const isQueueLooping = queue.loop;
                queue.loop = false
                queue.audioPlayer.stop(true);
                if (isQueueLooping) queue.loop = true;

                if (numDeletedTracks == 0 && queue.lastTrack) {
                    return interaction.reply({ embeds: [newEmbed("success", interaction.user, "``" + queue.lastTrack.title + "`` a été retiré de la file d'attente.")] });
                }
            }

            return interaction.reply({ embeds: [newEmbed("success", interaction.user, "``" + numDeletedTracks + "`` " + (numDeletedTracks > 1 ? "chansons ont été retirés" : "chanson a été retirée") + " de la file d'attente.")] });
        }

        return await interaction.reply({
            embeds: [newEmbed("error", interaction.user, 'Mauvaise utilisation !', 'Veuillez utiliser des numéros de chanson valides.')],
            ephemeral: true
        });
    } catch (error) { console.error(error); }
}