//
// nowplaying command
//

import { ChannelType, CommandInteraction } from "discord.js";
import { SlashCommandBuilder } from "@discordjs/builders";
import { AudioPlayerStatus } from '@discordjs/voice';
import { msToTime, newEmbed } from "../index.js";
import { queues, Track } from "../modules/music.js";
import progressbar from 'string-progressbar';

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("nowplaying")
    .setDescription("Affiche la chanson en cours de lecture.");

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

        let bar = progressbar.splitBar((queue.audioPlayer.state.resource.metadata as Track).duration === 0 ? queue.audioPlayer.state.resource.playbackDuration : (queue.audioPlayer.state.resource.metadata as Track).duration, queue.audioPlayer.state.resource.playbackDuration, 25)[0];
        if (!bar?.includes("🔘")) bar = bar?.replace("▬", "🔘");

        const playingStatus = () => {
            let icons = [];

            if (queue.audioPlayer.state.status === AudioPlayerStatus.Paused) icons.push("⏸");
            if (queue.loop) icons.push("🔄");
            if (queue.loopSong) icons.push("🔂");
            if (queue.volume === 0) icons.push("🔇")

            return icons.join(" • ");
        }

        let nowPlaying = newEmbed("custom", interaction.user, "En cours 🎶", undefined, (queue.audioPlayer.state.resource.metadata as Track).thumbnail, '#69AFE9');
        nowPlaying.setDescription(
            "[" + (queue.audioPlayer.state.resource.metadata as Track).title + "](" + (queue.audioPlayer.state.resource.metadata as Track).url + ")" +
            "\n\n**Demandé par:** " + (queue.audioPlayer.state.resource.metadata as Track).requester.toString() + " ``" + (queue.audioPlayer.state.resource.metadata as Track).requester.user.tag + "``" +
            "\n\n**Temps restant:** ``" + ((queue.audioPlayer.state.resource.metadata as Track).duration === 0 ? msToTime(queue.audioPlayer.state.resource.playbackDuration) + " / " + "◉ En direct" : msToTime((queue.audioPlayer.state.resource.metadata as Track).duration - queue.audioPlayer.state.resource.playbackDuration)) + "``" +
            ((queue.audioPlayer.state.resource.metadata as Track).duration !== 0 ? ("\n\n**" + bar + "**") : "") +
            (playingStatus() ? "\n\n**" + playingStatus() + "**" : "")
        );

        return interaction.reply({ embeds: [nowPlaying] });
    } catch (error) { console.error(error); }
}